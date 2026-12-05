import fs from "fs";
import path from "path";
import { ethers } from "ethers";
import {
  TitanRouterVaultAbi,
  TitanReactiveBrainAbi,
  bundledDeployments,
} from "../contracts/abi/generated.mjs";

export const BASE_SEPOLIA_RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
export const LASNA_RPC = process.env.LASNA_RPC || "https://lasna-rpc.rnk.dev/";

export const OMNI_ADDRESSES = {
  lasnaSystemContract: "0x8888888888888888888888888888888888888888",
  baseSepoliaCallbackProxy: "0x476F44b11F5C942c58f4c8E3d0300E5710743585",
  unichainSepoliaCallbackProxy: "0x775c9B990ADe401060B78D0e98684eEf8d2466C1",
  baseSepoliaReactFaucet: "0x2afaFD298b23b62760711756088F75B7409f5967",
};

export function loadDeployments() {
  const depPath = path.resolve("deployments.json");
  if (fs.existsSync(depPath)) {
    try {
      return JSON.parse(fs.readFileSync(depPath, "utf8"));
    } catch {
      return bundledDeployments;
    }
  }
  return bundledDeployments || null;
}

export function loadAbi(name) {
  const p = path.resolve("artifacts", "contracts", `${name}.sol`, `${name}.json`);
  if (fs.existsSync(p)) {
    return JSON.parse(fs.readFileSync(p, "utf8")).abi;
  }
  if (name === "TitanRouterVault") return TitanRouterVaultAbi;
  if (name === "TitanReactiveBrain") return TitanReactiveBrainAbi;
  return [];
}

/// @notice Pure exact mirror of TitanReactiveBrain._scoreMLP used ONLY when no live Lasna address is deployed yet
export function computeSolidityMlp(uniqueVictims, outflowEth, isVerifiedSpender, deltaSeconds) {
  const relu = (v) => (v > 0n ? v : 0n);
  const v = BigInt(uniqueVictims);
  const outflowWei = ethers.parseEther(String(outflowEth));
  const maxNorm = ethers.parseEther("1");
  const x0 = v > 4n ? 1000n : v * 250n;
  const scaled = (outflowWei * 1000n) / maxNorm;
  const x1 = scaled > 1000n ? 1000n : scaled;
  const x2 = isVerifiedSpender ? 0n : 1000n;
  const dt = BigInt(deltaSeconds);
  const x3 = v <= 1n ? 150n : dt >= 15n ? 100n : 1000n - dt * 60n;

  const h = [
    relu((900n * x0 + 250n * x1 + 950n * x2 + 300n * x3) / 1000n - 1100n),
    relu((450n * x0 + 200n * x1 + 850n * x2 + 700n * x3) / 1000n - 950n),
    relu((700n * x0 + 800n * x1 + 500n * x2 + 250n * x3) / 1000n - 1050n),
    relu((300n * x0 + 300n * x1 - 1200n * x2 + 200n * x3) / 1000n + 200n),
    relu((-800n * x0 + 100n * x1 + 600n * x2 - 200n * x3) / 1000n + 350n),
    relu((1100n * x0 + 400n * x1 + 700n * x2 + 500n * x3) / 1000n - 1500n),
  ];

  let score =
    (720n * h[0] + 480n * h[1] + 520n * h[2] - 900n * h[3] - 550n * h[4] + 850n * h[5]) / 1000n +
    120n;
  if (score < 0n) score = 0n;
  if (score > 1000n) score = 1000n;

  return {
    score: Number(score),
    hidden: h.map((n) => Number(n)),
  };
}

export async function probeRpc(url, method) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", method, params: [], id: 1 }),
    });
    const json = await res.json();
    return { ok: res.ok, httpStatus: res.status, latencyMs: Date.now() - t0, result: json.result };
  } catch (err) {
    return { ok: false, error: err.message, latencyMs: Date.now() - t0 };
  }
}

export function getHealthPayload() {
  return {
    ok: true,
    mode: "live-testnet-workflow",
    deployed: Boolean(loadDeployments()),
  };
}

export function getConfigPayload() {
  return {
    networks: {
      baseSepolia: {
        chainId: 84532,
        chainHex: "0x14a34",
        rpc: BASE_SEPOLIA_RPC,
        explorer: "https://sepolia.basescan.org",
      },
      reactiveLasna: {
        chainId: 5318007,
        chainHex: "0x512577",
        rpc: LASNA_RPC,
        explorer: "https://lasna.reactscan.net",
      },
    },
    omniAddresses: OMNI_ADDRESSES,
    deployments: loadDeployments(),
    abis: {
      TitanRouterVault: loadAbi("TitanRouterVault"),
      TitanReactiveBrain: loadAbi("TitanReactiveBrain"),
    },
  };
}

export async function getRpcStatusPayload() {
  const [baseSepolia, reactiveLasna] = await Promise.all([
    probeRpc(BASE_SEPOLIA_RPC, "eth_blockNumber"),
    probeRpc(LASNA_RPC, "eth_chainId"),
  ]);
  return { baseSepolia, reactiveLasna };
}

export async function evaluateLiveMlpPayload(body = {}) {
  const victims = Math.max(1, Math.min(10, Number(body.uniqueVictims ?? 3)));
  const outflowEth = String(body.totalOutflowEth ?? "1.2");
  const verified = Boolean(body.isVerifiedSpender ?? false);
  const dt = Math.max(0, Math.min(30, Number(body.deltaSeconds ?? 2)));
  const brainAddress = body.brainAddress || loadDeployments()?.reactiveLasna?.titanReactiveBrain;

  if (brainAddress && ethers.isAddress(brainAddress)) {
    try {
      const lasnaProvider = new ethers.JsonRpcProvider(LASNA_RPC);
      const brain = new ethers.Contract(brainAddress, loadAbi("TitanReactiveBrain"), lasnaProvider);
      const [score, hidden] = await brain.inspectScore(
        victims,
        ethers.parseEther(outflowEth),
        verified,
        dt
      );
      return {
        status: 200,
        body: {
          source: "live-lasna-contract",
          brainAddress,
          riskScore: Number(score),
          threshold: 700,
          wouldQuarantine: !verified && victims >= 3 && Number(score) >= 700,
          hiddenNeurons: hidden.map((h) => Number(h)),
        },
      };
    } catch (err) {
      return {
        status: 502,
        body: { error: `Lasna RPC call failed: ${err.message}` },
      };
    }
  }

  const exact = computeSolidityMlp(victims, outflowEth, verified, dt);
  return {
    status: 200,
    body: {
      source: "solidity-exact-math-predeploy",
      brainAddress: null,
      riskScore: exact.score,
      threshold: 700,
      wouldQuarantine: !verified && victims >= 3 && exact.score >= 700,
      hiddenNeurons: exact.hidden,
    },
  };
}
