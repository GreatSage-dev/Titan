# Titan

**Stop hijacked dApp frontends in 1.5 seconds — surgical cross-chain spender quarantine powered by an on-chain neural network inside Reactive Omni.**

*Track: **Reactive Meets AI** · Reactive Omni Buildathon (DoraHacks)*

## The Problem
In October 2026, a compromised third-party script (DebugBear) on Polymarket drained **$2.7M** from user wallets while the core smart contracts remained completely safe. Existing defenses either guard one wallet at a time or halt an entire protocol/pool—punishing every legitimate user.

## How Titan Works (50/50 Throttle + On-Chain MLP)
1. **Origin Vault (`TitanRouterVault.sol` on Base Sepolia `84532`):** Users deposit funds and execute flows to routers/spenders. Every flow emits `FlowExecuted(user, spender, amount, isVerifiedSpender, timestamp)`.
2. **On-Chain Neural Brain (`TitanReactiveBrain.sol` on Reactive Lasna `5318007`):** Subscribes to `FlowExecuted` via Reactive Omni's unified single-environment system contract (`0x8888...8888`, ~1s CometBFT finality, zero RVM split-brain). Inside `react(LogRecord)`, a deterministic quantized **`4 → 6 → 1` ReLU integer MLP** scores cross-user herd telemetry (`uniqueVictims`, `outflowVelocity`, `unverifiedFlag`, `burstCompression`) with per-epoch anti-Sybil wallet deduplication.
3. **Surgical Cross-Chain Quarantine (Brake + Accelerator):**
   - **Brake:** The moment ≥ 3 distinct victims hit a brand-new unverified spender with MLP score `≥ 700`, Titan emits authenticated cross-chain `Callback` events to **Base Sepolia** and **Unichain Sepolia**, blacklisting **only that rogue spender**. Victim 4 reverts (`SpenderIsQuarantined`).
   - **Accelerator:** Legitimate verified routers continue executing at 100% uptime with zero pause and zero off-chain keepers.

## Verified Evidence (Zero-Mock)
- **Hardhat Contract Suite (`npm test`):** `6/6` passing (50% Accelerator, 50% DebugBear Replay across Base + Unichain, Anti-Sybil single-wallet spam, unauthorized callback/RVM rejection, MLP inspection, and segregated `IPayer` callback reserve regression).
- **On-Chain MLP Benchmark (`npm run verify:mlp`):** `200/200` cases (`50 TP / 150 TN / 0 FP / 0 FN` — **100% accuracy**) directly against compiled Solidity bytecode.
- **Security Audit:** See [AUDIT.md](./AUDIT.md) and [VERIFY.md](./VERIFY.md).

## Quickstart
```bash
npm install
npm test                # 6/6 Hardhat EVM tests
npm run verify:mlp      # 200/200 on-chain MLP verification
npm run start:api       # Launches Real-EVM backend + interactive UI at http://localhost:4000
```

## Live Testnet Deployment (Base Sepolia + Reactive Lasna)
```bash
# 1. Fund deployer wallet with Base Sepolia ETH + Lasna lREACT (faucet: 0x2afaFD298b23b62760711756088F75B7409f5967)
PRIVATE_KEY=0x... npm run deploy:live
# 2. Execute live end-to-end 3-victim drain -> autonomous Lasna callback -> 4th victim blocked -> normal swap succeeds
PRIVATE_KEY=0x... node scripts/run-live-loop.mjs
```

*Implemented vs. Pending:* Smart contracts, 4→6→1 integer MLP, Hardhat suite, 200-case verifier, Real-EVM API, interactive workbench UI, and live deployment/loop scripts are complete and verified (`exit code 0`). Live testnet contract addresses and Basescan/Reactscan tx hashes are written automatically to `deployments.json` upon running `deploy:live` and `run-live-loop.mjs`.
