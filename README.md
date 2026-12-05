# Titan

**Stop hijacked dApp frontends in 1 second — surgical cross-chain spender quarantine powered by an on-chain neural network inside Reactive Omni.**

*Track: **Reactive Meets AI** · Reactive Omni Buildathon (DoraHacks)*

## Live Testnet Deployment & Verified Proofs (Base Sepolia ↔ Reactive Lasna)
- **`TitanReactiveBrain` (Reactive Lasna `5318007`):** [`0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11`](https://lasna.reactscan.net/address/0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11)
- **`TitanRouterVault` (Base Sepolia `84532`):** [`0xc867bc98E13caA891a77a5D5b07f197C2c09499c`](https://sepolia.basescan.org/address/0xc867bc98E13caA891a77a5D5b07f197C2c09499c)
- **Lasna Subscription Tx:** [`0xe2a4fffb8f99b5603f08a62995e7ed254cdbbdac86a7fc640aa04592ad098d3b`](https://lasna.reactscan.net/tx/0xe2a4fffb8f99b5603f08a62995e7ed254cdbbdac86a7fc640aa04592ad098d3b)
- **Live E2E Benchmark (`3/3` consecutive rounds passed · `1s` median origin-to-callback latency · `15` `react()` evaluations):**
  - **Round 1 (`2s` E2E):** 3rd victim [`0x04fca198...`](https://sepolia.basescan.org/tx/0x04fca1982ce152365a18b2cdf6d8647cae01e706ce1cec1024cd6435fcbe6ec6) → Autonomous Quarantine Callback [`0x1f354765...`](https://sepolia.basescan.org/tx/0x1f354765c8c4bbbfdddc9abd42a2071218d3a1543977ce5beaccc7378e63a698) → Post-Quarantine Normal Router Swap [`0x64a57f04...`](https://sepolia.basescan.org/tx/0x64a57f048bb95d25cb2a575e588fc80d46a323c485b766b0f1bda6e8026d2207)
  - **Round 2 (`1s` E2E):** 3rd victim [`0x3517e4af...`](https://sepolia.basescan.org/tx/0x3517e4afc20dd23d4afc4a623aa19b9a05df66bfab57623bd687c6fe95cf6075) → Autonomous Quarantine Callback [`0xdabd5ba2...`](https://sepolia.basescan.org/tx/0xdabd5ba2c5cd4845193a711a5ac88fee3ecc7273c4b8e381dea94e3572c0c566) → Post-Quarantine Normal Router Swap [`0xa0faaf15...`](https://sepolia.basescan.org/tx/0xa0faaf15a7ccd0b9d4e89a747f5f99c7f458d8b56977e02e04fa34da81112f2d)
  - **Round 3 (`1s` E2E):** 3rd victim [`0x8db81318...`](https://sepolia.basescan.org/tx/0x8db81318c07125d3f859881a49a80a15d613ed2e8ff8ee8a70f13184597cd9df) → Autonomous Quarantine Callback [`0xa16b3365...`](https://sepolia.basescan.org/tx/0xa16b3365d236354afe584fba9ce089280011786c990bd8a0b8c101c0cd7c4f91) → Post-Quarantine Normal Router Swap [`0x5eb22342...`](https://sepolia.basescan.org/tx/0x5eb223422c0295f26915454c66ce1509fa4d4551dccd54cc73b5a6b95fc3b90b)

## The Problem
In October 2026, a compromised third-party script (DebugBear) on Polymarket drained **$2.7M** from user wallets while the core smart contracts remained completely safe. Existing defenses either guard one wallet at a time or freeze an entire protocol/pool—punishing every legitimate user.

## How Titan Works (50/50 Throttle + On-Chain 4→6→1 MLP)
1. **Origin & Destination Vault (`TitanRouterVault.sol` on Base Sepolia `84532`):** Users deposit ETH and execute flows through routers or spenders (`FlowExecuted`). Implements Reactive `IPayer` with strict segregation between `totalUserDeposits` and `callbackReserve`, plus dual authorization (`msg.sender == callbackProxy` AND `callbackSender_ == address(TitanReactiveBrain)`).
2. **Unified-State Neural Brain (`TitanReactiveBrain.sol` on Reactive Lasna `5318007`):** Subscribes via Reactive Omni (`0x8888...8888`). Inside `react(LogRecord)`, a deterministic quantized **`4 → 6 → 1` ReLU integer MLP** scores cross-user herd telemetry (`uniqueVictims`, `outflowVelocity`, `unverifiedFlag`, `burstCompression`) with 30-second sliding-window epoch rollover and per-epoch anti-Sybil wallet deduplication.
3. **Surgical Cross-Chain Quarantine (`requestCallbackV_1_0`):**
   - **Brake:** When `>= 3` distinct victims hit an unverified spender and the on-chain MLP scores `>= 700` (`1000/1000` in live rounds), Reactive Omni dispatches `quarantineSpender(...)` in **1–2 seconds**, reverting Victim 4+ with `SpenderIsQuarantined`.
   - **Accelerator:** Legitimate verified DEX routers continue settling at 100% uptime with zero pause and zero off-chain keepers.

## Local Verification & Quickstart
```bash
npm install
npm test                # 9/9 Hardhat tests (includes 100-flow fuzz invariant + epoch rollover + IPayer regression)
npm run verify:mlp      # 200/200 on-chain MLP accuracy (50 TP / 150 TN / 0 FP / 0 FN)
npm run start:api       # Serves Landing Page (/) and Live MetaMask Console (/console) at http://localhost:4000
```

See [AUDIT.md](./AUDIT.md), [VERIFY.md](./VERIFY.md), and [deployments.json](./deployments.json) for full machine-verifiable receipts.
