import { ethers } from "ethers";
import fs from "fs";
import path from "path";

const BASE_SEPOLIA_RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
const LASNA_RPC = process.env.LASNA_RPC || "https://lasna-rpc.rnk.dev/";
const BASE_FAUCET = "0x2afaFD298b23b62760711756088F75B7409f5967";

function loadArtifact(name) {
  return JSON.parse(
    fs.readFileSync(path.resolve("artifacts", "contracts", `${name}.sol`, `${name}.json`), "utf8")
  );
}

async function main() {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) {
    console.error("Set PRIVATE_KEY (testnet-only wallet) before running post-faucet verification.");
    process.exit(1);
  }

  const baseProvider = new ethers.JsonRpcProvider(BASE_SEPOLIA_RPC);
  const lasnaProvider = new ethers.JsonRpcProvider(LASNA_RPC);
  const baseWallet = new ethers.Wallet(pk, baseProvider);
  const lasnaWallet = new ethers.Wallet(pk, lasnaProvider);

  // GATE 0: Check balances on Base Sepolia + Reactive Lasna
  const baseBal = await baseProvider.getBalance(baseWallet.address);
  const lasnaBal = await lasnaProvider.getBalance(lasnaWallet.address);
  console.log("Deployer:", baseWallet.address);
  console.log("Base Sepolia ETH:", ethers.formatEther(baseBal));
  console.log("Reactive Lasna lREACT:", ethers.formatEther(lasnaBal));

  if (baseBal < ethers.parseEther("0.012")) {
    console.error("BLOCKED: Need >= 0.012 Base Sepolia ETH for deployment + 4 victim txs.");
    process.exit(1);
  }
  if (lasnaBal < ethers.parseEther("0.05")) {
    console.error(
      `BLOCKED: Need >= 0.05 Lasna lREACT. Send 0.01 Base Sepolia ETH to Reactive faucet ${BASE_FAUCET} to mint lREACT automatically.`
    );
    process.exit(1);
  }

  if (!fs.existsSync("deployments.json")) {
    console.error("Run `npm run deploy:live` first to deploy TitanRouterVault & TitanReactiveBrain.");
    process.exit(1);
  }

  const dep = JSON.parse(fs.readFileSync("deployments.json", "utf8"));
  const vault = new ethers.Contract(
    dep.baseSepolia.titanRouterVault,
    loadArtifact("TitanRouterVault").abi,
    baseWallet
  );
  const brain = new ethers.Contract(
    dep.reactiveLasna.titanReactiveBrain,
    loadArtifact("TitanReactiveBrain").abi,
    lasnaProvider
  );

  const verifiedRouter = ethers.Wallet.createRandom().address;
  const rogueSpender = ethers.Wallet.createRandom().address;
  const victims = [0, 1, 2, 3].map(() => ethers.Wallet.createRandom().connect(baseProvider));

  console.log("\n[TEST 1] Whitelisting verified DEX router on Base Sepolia...");
  const txWl = await vault.setVerifiedSpender(verifiedRouter, true);
  await txWl.wait();

  console.log("[TEST 2] Funding 4 victim wallets + depositing into TitanRouterVault...");
  for (const v of victims) {
    await (await baseWallet.sendTransaction({ to: v.address, value: ethers.parseEther("0.0012") })).wait();
    await (await vault.connect(v).deposit({ value: ethers.parseEther("0.0004") })).wait();
  }
  await (await vault.deposit({ value: ethers.parseEther("0.0006") })).wait();

  console.log("[TEST 3 — 50% ACCELERATOR] Executing legitimate swap on verifiedRouter...");
  const preSwapTx = await vault.executeFlow(verifiedRouter, ethers.parseEther("0.0002"));
  const preSwapRcpt = await preSwapTx.wait();
  console.log("  -> Settled:", `https://sepolia.basescan.org/tx/${preSwapRcpt.hash}`);

  console.log("[TEST 4 — 50% SURGICAL BRAKE] Firing 3-victim DebugBear drain to rogueSpender...");
  const drainTxs = [];
  let thirdVictimTs = 0;
  for (let i = 0; i < 3; i++) {
    const tx = await vault.connect(victims[i]).executeFlow(rogueSpender, ethers.parseEther("0.00015"));
    const rcpt = await tx.wait();
    const blk = await baseProvider.getBlock(rcpt.blockNumber);
    thirdVictimTs = blk.timestamp;
    drainTxs.push({ victim: victims[i].address, txHash: rcpt.hash, block: rcpt.blockNumber, ts: blk.timestamp });
    console.log(`  -> Victim ${i + 1}:`, `https://sepolia.basescan.org/tx/${rcpt.hash}`);
  }

  console.log("[TEST 5 — AUTONOMOUS CALLBACK] Polling Base Sepolia for Reactive Lasna quarantine...");
  let quarantined = false;
  let quarantineTs = 0;
  for (let i = 0; i < 35; i++) {
    quarantined = await vault.quarantinedSpenders(rogueSpender);
    if (quarantined) {
      quarantineTs = Number(await vault.quarantineTimestamp(rogueSpender));
      break;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }

  const latencySeconds = quarantined ? Math.max(0, quarantineTs - thirdVictimTs) : null;
  console.log("  -> Quarantined:", quarantined, "| Measured E2E Latency:", latencySeconds, "s");

  console.log("[TEST 6 — VICTIM 4 BLOCKED + POST-QUARANTINE NORMAL SWAP + SOLVENCY INVARIANT]");
  let victim4Blocked = false;
  if (quarantined) {
    try {
      await vault.connect(victims[3]).executeFlow.staticCall(rogueSpender, ethers.parseEther("0.00015"));
    } catch {
      victim4Blocked = true;
    }
  }
  const postSwapTx = await vault.executeFlow(verifiedRouter, ethers.parseEther("0.0002"));
  const postSwapRcpt = await postSwapTx.wait();

  const vaultEth = await baseProvider.getBalance(dep.baseSepolia.titanRouterVault);
  const totalUserDeposits = await vault.totalUserDeposits();
  const callbackReserve = await vault.callbackReserve();
  const solvent = vaultEth >= totalUserDeposits + callbackReserve;
  const lasnaStats = await brain.spenderStats(rogueSpender);

  const report = {
    verifiedAt: new Date().toISOString(),
    verifiedRouter,
    rogueSpender,
    preQuarantineNormalSwapTx: preSwapRcpt.hash,
    drainTxs,
    quarantinedOnBaseSepolia: quarantined,
    measuredLatencySeconds: latencySeconds,
    victim4Blocked,
    postQuarantineNormalSwapTx: postSwapRcpt.hash,
    routerRemainedActive: !(await vault.quarantinedSpenders(verifiedRouter)),
    lasnaMlpScore: Number(lasnaStats.lastRiskScore),
    lasnaUniqueVictims: Number(lasnaStats.uniqueVictimCount),
    solvencyInvariantPassed: solvent,
  };

  dep.liveProof = report;
  fs.writeFileSync("deployments.json", JSON.stringify(dep, null, 2));
  console.log("\n=== LIVE POST-FAUCET PROOF SUMMARY ===");
  console.log(JSON.stringify(report, null, 2));

  if (!quarantined || !victim4Blocked || !solvent) {
    console.error("One or more live post-faucet assertions failed.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
