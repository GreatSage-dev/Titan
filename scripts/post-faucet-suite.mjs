import { ethers } from "ethers";
import fs from "fs";
import path from "path";

const BASE_SEPOLIA_RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
const LASNA_RPC = process.env.LASNA_RPC || "https://lasna-rpc.rnk.dev/";
const BASE_FAUCET = "0x2afaFD298b23b62760711756088F75B7409f5967";
const ROUNDS = Number(process.env.LIVE_ROUNDS || 3);

function loadArtifact(name) {
  return JSON.parse(
    fs.readFileSync(path.resolve("artifacts", "contracts", `${name}.sol`, `${name}.json`), "utf8")
  );
}

async function withRetry(fn, label) {
  for (let i = 0; i < 4; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === 3) throw err;
      console.log(`  [retry ${i + 1}] ${label}: ${err.shortMessage || err.message}`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

async function main() {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) {
    console.error("Set PRIVATE_KEY (testnet-only wallet) before running post-faucet verification.");
    process.exit(1);
  }
  if (!fs.existsSync("deployments.json")) {
    console.error("Run `npm run deploy:live` first.");
    process.exit(1);
  }

  const dep = JSON.parse(fs.readFileSync("deployments.json", "utf8"));
  const baseProvider = new ethers.JsonRpcProvider(BASE_SEPOLIA_RPC);
  const lasnaProvider = new ethers.JsonRpcProvider(LASNA_RPC);
  const baseWallet = new ethers.Wallet(pk, baseProvider);
  const lasnaWallet = new ethers.Wallet(pk, lasnaProvider);

  const baseBal = await baseProvider.getBalance(baseWallet.address);
  const lasnaBal = await lasnaProvider.getBalance(lasnaWallet.address);
  console.log("Deployer:", baseWallet.address);
  console.log("Base Sepolia ETH:", ethers.formatEther(baseBal));
  console.log("Lasna Brain lREACT:", ethers.formatEther(await lasnaProvider.getBalance(dep.reactiveLasna.titanReactiveBrain)));

  const vault = new ethers.Contract(
    dep.baseSepolia.titanRouterVault,
    loadArtifact("TitanRouterVault").abi,
    baseWallet
  );
  const brainRead = new ethers.Contract(
    dep.reactiveLasna.titanReactiveBrain,
    loadArtifact("TitanReactiveBrain").abi,
    lasnaProvider
  );

  const verifiedRouter = ethers.Wallet.createRandom().address;
  console.log("\n[SETUP] Whitelisting verified DEX router:", verifiedRouter);
  await (await withRetry(() => vault.setVerifiedSpender(verifiedRouter, true), "whitelist")).wait();

  const victims = [0, 1, 2, 3].map(() => ethers.Wallet.createRandom().connect(baseProvider));
  console.log("[SETUP] Funding 4 victim wallets + depositing into TitanRouterVault...");
  for (const v of victims) {
    await (await withRetry(() => baseWallet.sendTransaction({ to: v.address, value: ethers.parseEther("0.0018") }), "fund")).wait();
    await (await withRetry(() => vault.connect(v).deposit({ value: ethers.parseEther("0.0008") }), "deposit")).wait();
  }
  await (await withRetry(() => vault.deposit({ value: ethers.parseEther("0.0015") }), "owner deposit")).wait();

  const roundsLog = [];
  const latencies = [];

  for (let r = 1; r <= ROUNDS; r++) {
    const rogueSpender = ethers.Wallet.createRandom().address;
    console.log(`\n=== LIVE ROUND ${r}/${ROUNDS} (rogueSpender=${rogueSpender}) ===`);

    const preTx = await withRetry(() => vault.executeFlow(verifiedRouter, ethers.parseEther("0.0001")), "preSwap");
    const preRcpt = await preTx.wait();
    console.log(`  [50% Accelerator] Pre-attack normal swap: https://sepolia.basescan.org/tx/${preRcpt.hash}`);

    const drainTxs = [];
    let thirdTs = 0;
    for (let i = 0; i < 3; i++) {
      const tx = await withRetry(
        () => vault.connect(victims[i]).executeFlow(rogueSpender, ethers.parseEther("0.0001")),
        `victim-${i + 1}`
      );
      const rcpt = await tx.wait();
      const blk = await withRetry(() => baseProvider.getBlock(rcpt.blockNumber), "getBlock");
      thirdTs = blk.timestamp;
      drainTxs.push({ victim: victims[i].address, txHash: rcpt.hash, block: rcpt.blockNumber, ts: blk.timestamp });
      console.log(`  [Victim ${i + 1}] https://sepolia.basescan.org/tx/${rcpt.hash}`);
    }

    console.log("  Waiting for autonomous Reactive Lasna -> Base Sepolia callback...");
    let quarantined = false;
    let quarantineTs = 0;
    let quarantineTxHash = null;
    for (let p = 0; p < 35; p++) {
      quarantined = await withRetry(() => vault.quarantinedSpenders(rogueSpender), "poll quarantine");
      if (quarantined) {
        quarantineTs = Number(await withRetry(() => vault.quarantineTimestamp(rogueSpender), "qTimestamp"));
        const latest = await withRetry(() => baseProvider.getBlockNumber(), "blockNum");
        const qLogs = await vault.queryFilter(vault.filters.SpenderQuarantined(rogueSpender), Math.max(0, latest - 200), latest);
        quarantineTxHash = qLogs[0]?.transactionHash || null;
        break;
      }
      await new Promise((res) => setTimeout(res, 2000));
    }

    const latency = quarantined ? Math.max(1, quarantineTs - thirdTs) : null;
    if (latency !== null) latencies.push(latency);
    console.log(`  [Callback] Quarantined=${quarantined} | Latency=${latency}s | Tx=${quarantineTxHash}`);

    let victim4Blocked = false;
    if (quarantined) {
      try {
        await vault.connect(victims[3]).executeFlow.staticCall(rogueSpender, ethers.parseEther("0.0001"));
      } catch {
        victim4Blocked = true;
      }
    }

    const postTx = await withRetry(() => vault.executeFlow(verifiedRouter, ethers.parseEther("0.0001")), "postSwap");
    const postRcpt = await postTx.wait();
    console.log(`  [50% Accelerator] Post-quarantine swap: https://sepolia.basescan.org/tx/${postRcpt.hash} | Victim4Blocked=${victim4Blocked}`);

    const lasnaStats = await brainRead.spenderStats(rogueSpender);
    roundsLog.push({
      round: r,
      rogueSpender,
      preSwapTx: preRcpt.hash,
      drainTxs,
      quarantined,
      quarantineTxHash,
      measuredLatencySeconds: latency,
      victim4Blocked,
      postSwapTx: postRcpt.hash,
      lasnaMlpScore: Number(lasnaStats.lastRiskScore),
      lasnaUniqueVictims: Number(lasnaStats.uniqueVictimCount),
    });
  }

  const vaultEth = await baseProvider.getBalance(dep.baseSepolia.titanRouterVault);
  const userDep = await vault.totalUserDeposits();
  const cbRes = await vault.callbackReserve();
  const solvent = vaultEth >= userDep + cbRes;

  latencies.sort((a, b) => a - b);
  const medianLatency = latencies.length ? latencies[Math.floor(latencies.length / 2)] : null;

  dep.liveProof = {
    verifiedAt: new Date().toISOString(),
    roundsTarget: ROUNDS,
    roundsPassed: roundsLog.filter((r) => r.quarantined && r.victim4Blocked).length,
    medianLatencySeconds: medianLatency,
    verifiedRouter,
    routerRemainedActive: !(await vault.quarantinedSpenders(verifiedRouter)),
    solvencyInvariantPassed: solvent,
    lasnaTotalEvaluations: Number(await brainRead.totalEvaluations()),
    lasnaTotalQuarantinesDispatched: Number(await brainRead.totalQuarantinesDispatched()),
    rounds: roundsLog,
  };

  fs.writeFileSync("deployments.json", JSON.stringify(dep, null, 2));
  console.log("\n=== LIVE MULTI-LOOP PROOF SUMMARY ===");
  console.log(JSON.stringify(dep.liveProof, null, 2));

  if (dep.liveProof.roundsPassed !== ROUNDS || !solvent) {
    console.error(`Only ${dep.liveProof.roundsPassed}/${ROUNDS} live rounds completed quarantine.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
