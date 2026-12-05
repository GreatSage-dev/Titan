# Titan

**Stop website hacks from draining wallets in 1 second — without pausing the app.**

Live App: [usetitan-now.vercel.app](https://usetitan-now.vercel.app/) · Live Wallet Console: [usetitan-now.vercel.app/console](https://usetitan-now.vercel.app/console)

---

## Understand Titan in 15 Seconds

**The Real Problem:**
In October 2026, hackers hijacked Polymarket's website with a malicious analytics tag and stole **\$2.7M** from users — even though the smart contracts never had a bug. Today's defenses either warn one wallet too late or pause the whole app, locking out every honest user.

**What Titan Does Instead:**
1. **Watches payments across users:** Instead of guessing from one transaction, Titan spots when **3+ different victims** suddenly send funds to the **same unknown address** within 30 seconds.
2. **Runs a brain inside Reactive Network:** A built-in neural network (`TitanReactiveBrain` on Reactive Lasna) scores that sudden burst from `0` to `1000`.
3. **Freezes only the thief in 1 second:** When risk hits `700+`, Reactive Network automatically locks that single bad address on Base Sepolia in **1 second** — while verified trading routers keep running with **0% downtime**.

| Proof Metric | Verified Result |
| :--- | :--- |
| **Live Block Speed** | **1s median** across 3/3 live testnet rounds (`2s`, `1s`, `1s`) |
| **Normal Users Paused** | **0%** — verified routers settle every trade uninterrupted |
| **AI Brain Accuracy** | **200 / 200 scenarios** (`0` false alarms, `0` missed drains) |
| **Safety Test Suite** | **9 / 9 passing** (including 100-flow randomized stress test) |

---

## Live Contracts & Explorer Proof

* **Live Console:** [usetitan-now.vercel.app/console](https://usetitan-now.vercel.app/console) (connect MetaMask on Base Sepolia to deposit, pay, and inspect live scores)
* **Vault (`TitanRouterVault` on Base Sepolia `84532`):** [`0xc867bc98E13caA891a77a5D5b07f197C2c09499c`](https://sepolia.basescan.org/address/0xc867bc98E13caA891a77a5D5b07f197C2c09499c)
* **AI Brain (`TitanReactiveBrain` on Reactive Lasna `5318007`):** [`0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11`](https://lasna.reactscan.net/address/0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11)
* **Reactive Subscription Tx:** [`0xe2a4fffb8f99b5603f08a62995e7ed254cdbbdac86a7fc640aa04592ad098d3b`](https://lasna.reactscan.net/tx/0xe2a4fffb8f99b5603f08a62995e7ed254cdbbdac86a7fc640aa04592ad098d3b)

<details>
<summary><strong>3 Live End-to-End Testnet Rounds (15 brain evaluations, 3 auto-blocks)</strong></summary>

- **Round 1 (`2s` E2E):** 3rd victim [`0x04fca198...`](https://sepolia.basescan.org/tx/0x04fca1982ce152365a18b2cdf6d8647cae01e706ce1cec1024cd6435fcbe6ec6) → Auto-Block Callback [`0x1f354765...`](https://sepolia.basescan.org/tx/0x1f354765c8c4bbbfdddc9abd42a2071218d3a1543977ce5beaccc7378e63a698) → Normal Swap Keeps Going [`0x64a57f04...`](https://sepolia.basescan.org/tx/0x64a57f048bb95d25cb2a575e588fc80d46a323c485b766b0f1bda6e8026d2207)
- **Round 2 (`1s` E2E):** 3rd victim [`0x3517e4af...`](https://sepolia.basescan.org/tx/0x3517e4afc20dd23d4afc4a623aa19b9a05df66bfab57623bd687c6fe95cf6075) → Auto-Block Callback [`0xdabd5ba2...`](https://sepolia.basescan.org/tx/0xdabd5ba2c5cd4845193a711a5ac88fee3ecc7273c4b8e381dea94e3572c0c566) → Normal Swap Keeps Going [`0xa0faaf15...`](https://sepolia.basescan.org/tx/0xa0faaf15a7ccd0b9d4e89a747f5f99c7f458d8b56977e02e04fa34da81112f2d)
- **Round 3 (`1s` E2E):** 3rd victim [`0x8db81318...`](https://sepolia.basescan.org/tx/0x8db81318c07125d3f859881a49a80a15d613ed2e8ff8ee8a70f13184597cd9df) → Auto-Block Callback [`0xa16b3365...`](https://sepolia.basescan.org/tx/0xa16b3365d236354afe584fba9ce089280011786c990bd8a0b8c101c0cd7c4f91) → Normal Swap Keeps Going [`0x5eb22342...`](https://sepolia.basescan.org/tx/0x5eb223422c0295f26915454c66ce1509fa4d4551dccd54cc73b5a6b95fc3b90b)

</details>

---

## Local Verification & Quickstart

```bash
npm install
npm test                # 9/9 contract safety + 100-flow randomized stress tests
npm run verify:mlp      # 200/200 neural network accuracy scenarios
npm run start:api       # Runs landing page (/) and console (/console) on localhost:4000
```

*Track: **Reactive Meets AI** · Reactive Omni Buildathon (DoraHacks)* · See [AUDIT.md](./AUDIT.md), [VERIFY.md](./VERIFY.md), and [deployments.json](./deployments.json).
