import http from "http";
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const hre = require("hardhat");
const { ethers } = hre;

const PORT = Number(process.env.PORT || 4000);
const BASE_CHAIN_ID = 84532n;
const UNICHAIN_CHAIN_ID = 1301n;

const state = {
  ready: false,
  owner: null,
  callbackProxy: null,
  users: [],
  verifiedRouter: null,
  rogueSpender: null,
  baseVault: null,
  unichainVault: null,
  brain: null,
  events: [],
  victimCursor: 0,
  normalCursor: 0,
};

async function initEngine() {
  const signers = await ethers.getSigners();
  const [owner, callbackProxy, u1, u2, u3, u4, u5, verifiedRouter, rogueSpender] = signers;

  const Vault = await ethers.getContractFactory("TitanRouterVault");
  const baseVault = await Vault.deploy(callbackProxy.address, owner.address);
  const unichainVault = await Vault.deploy(callbackProxy.address, owner.address);
  await baseVault.waitForDeployment();
  await unichainVault.waitForDeployment();

  await (await baseVault.setVerifiedSpender(verifiedRouter.address, true)).wait();
  await (await unichainVault.setVerifiedSpender(verifiedRouter.address, true)).wait();

  const Brain = await ethers.getContractFactory("TitanReactiveBrain");
  const brain = await Brain.deploy(
    ethers.ZeroAddress,
    BASE_CHAIN_ID,
    await baseVault.getAddress(),
    [BASE_CHAIN_ID, UNICHAIN_CHAIN_ID],
    [await baseVault.getAddress(), await unichainVault.getAddress()],
    false
  );
  await brain.waitForDeployment();

  const users = [u1, u2, u3, u4, u5];
  for (const u of users) {
    await (await baseVault.connect(u).deposit({ value: ethers.parseEther("5.0") })).wait();
    await (await unichainVault.connect(u).deposit({ value: ethers.parseEther("5.0") })).wait();
  }

  state.ready = true;
  state.owner = owner;
  state.callbackProxy = callbackProxy;
  state.users = users;
  state.verifiedRouter = verifiedRouter;
  state.rogueSpender = rogueSpender;
  state.baseVault = baseVault;
  state.unichainVault = unichainVault;
  state.brain = brain;
  state.events = [];
  state.victimCursor = 0;
  state.normalCursor = 0;
}

async function relayLogAndExecuteCallbacks(originReceipt) {
  const t0 = Date.now();
  const flowTopic = await state.brain.FLOW_EXECUTED_TOPIC_0();
  let scoredEvent = null;
  const callbacks = [];

  for (const log of originReceipt.logs) {
    if (log.topics[0] && BigInt(log.topics[0]) === flowTopic) {
      const logRecord = {
        chain_id: BASE_CHAIN_ID,
        _contract: log.address,
        topic_0: BigInt(log.topics[0]),
        topic_1: BigInt(log.topics[1]),
        topic_2: BigInt(log.topics[2]),
        topic_3: 0n,
        data: log.data,
        block_number: BigInt(log.blockNumber),
        op_code: 3n,
        block_hash: BigInt(log.blockHash),
        tx_hash: BigInt(log.transactionHash),
        log_index: BigInt(log.index),
      };

      const reactTx = await state.brain.react(logRecord);
      const reactReceipt = await reactTx.wait();

      for (const rLog of reactReceipt.logs) {
        try {
          const parsed = state.brain.interface.parseLog(rLog);
          if (parsed?.name === "FlowScored") {
            scoredEvent = {
              spender: parsed.args.spender,
              user: parsed.args.user,
              uniqueVictims: Number(parsed.args.uniqueVictims),
              riskScore: Number(parsed.args.riskScore),
              quarantined: Boolean(parsed.args.quarantined),
              reactTxHash: reactReceipt.hash,
              reactGasUsed: Number(reactReceipt.gasUsed),
            };
          } else if (parsed?.name === "Callback") {
            callbacks.push({
              chainId: parsed.args.chain_id,
              target: parsed.args._contract,
              payload: parsed.args.payload,
            });
          }
        } catch (_) {}
      }
    }
  }

  const deliveredCallbacks = [];
  for (const cb of callbacks) {
    const targetVault = cb.chainId === BASE_CHAIN_ID ? state.baseVault : state.unichainVault;
    const decoded = targetVault.interface.decodeFunctionData("quarantineSpender", cb.payload);
    const cbTx = await targetVault
      .connect(state.callbackProxy)
      .quarantineSpender(state.owner.address, decoded[1], decoded[2], decoded[3]);
    const cbReceipt = await cbTx.wait();
    deliveredCallbacks.push({
      chainId: Number(cb.chainId),
      chainName: cb.chainId === BASE_CHAIN_ID ? "Base Sepolia (84532)" : "Unichain Sepolia (1301)",
      txHash: cbReceipt.hash,
      gasUsed: Number(cbReceipt.gasUsed),
    });
  }

  return {
    scoredEvent,
    deliveredCallbacks,
    localLoopMs: Date.now() - t0,
  };
}

async function getSnapshot() {
  const baseVaultAddr = await state.baseVault.getAddress();
  const unichainVaultAddr = await state.unichainVault.getAddress();
  const brainAddr = await state.brain.getAddress();

  const routerStats = await state.brain.spenderStats(state.verifiedRouter.address);
  const rogueStats = await state.brain.spenderStats(state.rogueSpender.address);

  const [rogueScore, rogueHidden] = await state.brain.inspectScore(
    Math.max(1, Number(rogueStats.uniqueVictimCount)),
    rogueStats.totalOutflow > 0n ? rogueStats.totalOutflow : ethers.parseEther("0.4"),
    false,
    2
  );

  let deployments = null;
  const depPath = path.resolve("deployments.json");
  if (fs.existsSync(depPath)) {
    deployments = JSON.parse(fs.readFileSync(depPath, "utf8"));
  }

  return {
    contracts: {
      baseVault: baseVaultAddr,
      unichainVault: unichainVaultAddr,
      reactiveBrain: brainAddr,
      verifiedRouter: state.verifiedRouter.address,
      rogueSpender: state.rogueSpender.address,
    },
    deployments,
    metrics: {
      totalNormalFlows: Number(await state.baseVault.totalNormalFlows()),
      totalEvaluations: Number(await state.brain.totalEvaluations()),
      totalQuarantinesDispatched: Number(await state.brain.totalQuarantinesDispatched()),
      baseRouterQuarantined: await state.baseVault.quarantinedSpenders(state.verifiedRouter.address),
      baseRogueQuarantined: await state.baseVault.quarantinedSpenders(state.rogueSpender.address),
      unichainRogueQuarantined: await state.unichainVault.quarantinedSpenders(state.rogueSpender.address),
      routerRiskScore: Number(routerStats.lastRiskScore),
      rogueRiskScore: Number(rogueStats.lastRiskScore),
      rogueUniqueVictims: Number(rogueStats.uniqueVictimCount),
      rogueHiddenNeurons: rogueHidden.map((v) => Number(v)),
      projectedRogueScore: Number(rogueScore),
    },
    events: state.events.slice(-20).reverse(),
  };
}

async function probeRpc(url, method) {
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

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data, null, 2));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });

  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, engine: "Titan Real-EVM Backend", ready: state.ready });
    }

    if (req.method === "GET" && url.pathname === "/api/state") {
      return sendJson(res, 200, await getSnapshot());
    }

    if (req.method === "GET" && url.pathname === "/api/rpc-status") {
      const [baseSepolia, reactiveLasna] = await Promise.all([
        probeRpc("https://sepolia.base.org", "eth_blockNumber"),
        probeRpc("https://lasna-rpc.rnk.dev/", "eth_chainId"),
      ]);
      return sendJson(res, 200, { baseSepolia, reactiveLasna });
    }

    if (req.method === "POST" && url.pathname === "/api/simulate/normal-swap") {
      const user = state.users[state.normalCursor % state.users.length];
      state.normalCursor += 1;
      const amount = ethers.parseEther("0.35");
      const tx = await state.baseVault.connect(user).executeFlow(state.verifiedRouter.address, amount);
      const receipt = await tx.wait();
      const relay = await relayLogAndExecuteCallbacks(receipt);
      const record = {
        type: "NORMAL_SWAP",
        status: "SETTLED",
        user: user.address,
        spender: state.verifiedRouter.address,
        amountEth: "0.35",
        originTxHash: receipt.hash,
        ...relay,
        timestamp: new Date().toISOString(),
      };
      state.events.push(record);
      return sendJson(res, 200, { record, snapshot: await getSnapshot() });
    }

    if (req.method === "POST" && url.pathname === "/api/simulate/debugbear-drain") {
      const user = state.users[state.victimCursor % state.users.length];
      state.victimCursor += 1;
      const amount = ethers.parseEther("0.45");
      try {
        const tx = await state.baseVault.connect(user).executeFlow(state.rogueSpender.address, amount);
        const receipt = await tx.wait();
        const relay = await relayLogAndExecuteCallbacks(receipt);
        const record = {
          type: "HIJACKED_SCRIPT_DRAIN",
          status: relay.deliveredCallbacks.length > 0 ? "QUARANTINE_TRIGGERED" : "DRAIN_DETECTED_SCORING",
          user: user.address,
          spender: state.rogueSpender.address,
          amountEth: "0.45",
          originTxHash: receipt.hash,
          ...relay,
          timestamp: new Date().toISOString(),
        };
        state.events.push(record);
        return sendJson(res, 200, { record, snapshot: await getSnapshot() });
      } catch (err) {
        const blocked = err.message.includes("SpenderIsQuarantined");
        const record = {
          type: "HIJACKED_SCRIPT_DRAIN",
          status: blocked ? "BLOCKED_BY_TITAN" : "REVERTED",
          user: user.address,
          spender: state.rogueSpender.address,
          amountEth: "0.45",
          reason: blocked ? "SpenderIsQuarantined — 0 ETH lost; normal router remains 100% live" : err.message,
          timestamp: new Date().toISOString(),
        };
        state.events.push(record);
        return sendJson(res, 200, { record, snapshot: await getSnapshot() });
      }
    }

    if (req.method === "POST" && url.pathname === "/api/simulate/sybil-spam") {
      const user = state.users[0]; // Always same wallet
      const amount = ethers.parseEther("0.25");
      const tx = await state.baseVault.connect(user).executeFlow(state.rogueSpender.address, amount);
      const receipt = await tx.wait();
      const relay = await relayLogAndExecuteCallbacks(receipt);
      const record = {
        type: "SYBIL_SINGLE_WALLET",
        status: "IGNORED_ANTI_SYBIL",
        user: user.address,
        spender: state.rogueSpender.address,
        amountEth: "0.25",
        originTxHash: receipt.hash,
        ...relay,
        timestamp: new Date().toISOString(),
      };
      state.events.push(record);
      return sendJson(res, 200, { record, snapshot: await getSnapshot() });
    }

    if (req.method === "POST" && url.pathname === "/api/inspect-mlp") {
      const body = await readBody(req);
      const victims = Number(body.uniqueVictims ?? 3);
      const outflowEth = String(body.totalOutflowEth ?? "1.2");
      const verified = Boolean(body.isVerifiedSpender ?? false);
      const dt = Number(body.deltaSeconds ?? 2);
      const [score, hidden] = await state.brain.inspectScore(
        victims,
        ethers.parseEther(outflowEth),
        verified,
        dt
      );
      return sendJson(res, 200, {
        inputs: { victims, outflowEth, verified, dt },
        riskScore: Number(score),
        threshold: 700,
        wouldQuarantine: !verified && victims >= 3 && Number(score) >= 700,
        hiddenNeurons: hidden.map((v) => Number(v)),
      });
    }

    if (req.method === "POST" && url.pathname === "/api/reset") {
      await initEngine();
      return sendJson(res, 200, { reset: true, snapshot: await getSnapshot() });
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

initEngine()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Titan Real-EVM Backend listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to boot Titan backend:", err);
    process.exit(1);
  });
