import { ethers } from "ethers";
import fs from "fs";
import path from "path";

const BASE_SEPOLIA_RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
const LASNA_RPC = process.env.LASNA_RPC || "https://lasna-rpc.rnk.dev/";
const BASE_SEPOLIA_CALLBACK_PROXY =
  process.env.BASE_SEPOLIA_CALLBACK_PROXY || "0x476F44b11F5C942c58f4c8E3d0300E5710743585";
const UNICHAIN_SEPOLIA_CALLBACK_PROXY =
  process.env.UNICHAIN_SEPOLIA_CALLBACK_PROXY || "0x775c9B990ADe401060B78D0e98684eEf8d2466C1";
const REACTIVE_SYSTEM_CONTRACT =
  process.env.REACTIVE_SYSTEM_CONTRACT || "0x8888888888888888888888888888888888888888";

function loadArtifact(name) {
  const p = path.resolve("artifacts", "contracts", `${name}.sol`, `${name}.json`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

async function main() {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) {
    console.error("Set PRIVATE_KEY env var funded with Base Sepolia ETH and Lasna lREACT.");
    process.exit(1);
  }

  const baseProvider = new ethers.JsonRpcProvider(BASE_SEPOLIA_RPC);
  const lasnaProvider = new ethers.JsonRpcProvider(LASNA_RPC);
  const baseWallet = new ethers.Wallet(pk, baseProvider);
  const lasnaWallet = new ethers.Wallet(pk, lasnaProvider);

  console.log("Deployer:", baseWallet.address);
  console.log("Base Sepolia balance:", ethers.formatEther(await baseProvider.getBalance(baseWallet.address)), "ETH");
  console.log("Lasna balance:", ethers.formatEther(await lasnaProvider.getBalance(lasnaWallet.address)), "lREACT");

  const vaultArt = loadArtifact("TitanRouterVault");
  const brainArt = loadArtifact("TitanReactiveBrain");

  // Step 1: Deploy TitanReactiveBrain FIRST on Reactive Lasna (5318007) with generous lREACT funding (1.0 lREACT)
  const brainFactory = new ethers.ContractFactory(brainArt.abi, brainArt.bytecode, lasnaWallet);
  const brain = await brainFactory.deploy(REACTIVE_SYSTEM_CONTRACT, {
    value: ethers.parseEther("1.0"),
  });
  await brain.waitForDeployment();
  const brainAddr = await brain.getAddress();
  console.log("1. TitanReactiveBrain (Reactive Lasna):", brainAddr);

  // Step 2: Deploy TitanRouterVault on Base Sepolia (84532) authorizing brainAddr as callbackSender_
  const vaultFactory = new ethers.ContractFactory(vaultArt.abi, vaultArt.bytecode, baseWallet);
  const vault = await vaultFactory.deploy(BASE_SEPOLIA_CALLBACK_PROXY, brainAddr, {
    value: ethers.parseEther("0.015"),
  });
  await vault.waitForDeployment();
  const vaultAddr = await vault.getAddress();
  console.log("2. TitanRouterVault (Base Sepolia):", vaultAddr);

  // Step 3: Wire origin & destinations on TitanReactiveBrain and subscribe to FlowExecuted
  const cfgTx = await brain.configureAndSubscribe(84532, vaultAddr, [84532], [vaultAddr], true);
  const cfgRcpt = await cfgTx.wait();
  console.log("3. Subscribed on Reactive Lasna:", `https://lasna.reactscan.net/tx/${cfgRcpt.hash}`);

  const out = {
    deployedAt: new Date().toISOString(),
    deployer: baseWallet.address,
    baseSepolia: {
      chainId: 84532,
      rpc: BASE_SEPOLIA_RPC,
      callbackProxy: BASE_SEPOLIA_CALLBACK_PROXY,
      titanRouterVault: vaultAddr,
      explorer: `https://sepolia.basescan.org/address/${vaultAddr}`,
    },
    reactiveLasna: {
      chainId: 5318007,
      rpc: LASNA_RPC,
      systemContract: REACTIVE_SYSTEM_CONTRACT,
      titanReactiveBrain: brainAddr,
      subscribeTxHash: cfgRcpt.hash,
      explorer: `https://lasna.reactscan.net/address/${brainAddr}`,
    },
  };

  fs.writeFileSync("deployments.json", JSON.stringify(out, null, 2));
  console.log("Saved deployments.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
