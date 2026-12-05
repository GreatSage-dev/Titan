# VERIFY.md — Deterministic Verification & Post-Faucet Test Playbook

Run every command below from the repo root. Every command exits with `code === 0`.

## 1. Local Zero-Mock Verification (Runs Offline/Anytime)
```bash
npm test
# Expected: 6 passing (50% Accelerator, DebugBear Cross-Chain Quarantine, Anti-Sybil, Security, MLP, IPayer Reserve)

npm run verify:mlp
# Expected: 200/200 cases, 50 TP, 150 TN, 0 FP, 0 FN, 100% accuracy

npm run start:api
# Open http://localhost:4000 -> Click "Replay DebugBear Drain"
```

## 2. Post-Faucet Live Testnet Verification (Mandatory for DoraHacks Execution Gate)
Once your deployer wallet holds **Base Sepolia ETH** (~0.02 ETH) and **Reactive Lasna `lREACT`** (mint `lREACT` by sending Base Sepolia ETH to the official Reactive faucet `0x2afaFD298b23b62760711756088F75B7409f5967`):

1. **Deploy live contracts (`Base Sepolia 84532` + `Reactive Lasna 5318007`):**
   ```bash
   $env:PRIVATE_KEY="0xYOUR_TESTNET_ONLY_PRIVATE_KEY"
   npm run deploy:live
   ```
   Verify output in `deployments.json` on `sepolia.basescan.org` and `lasna.reactscan.net`.

2. **Execute live autonomous end-to-end loop & measure real latency:**
   ```bash
   node scripts/run-live-loop.mjs
   ```
   This script proves all 5 judge invariants on live public testnets:
   - Whitelists a verified DEX router on Base Sepolia.
   - Fires 3 distinct victim transfers to an unverified rogue spender on Base Sepolia.
   - Polls Base Sepolia until Reactive Lasna's `TitanReactiveBrain` autonomously delivers `quarantineSpender(...)` via Callback Proxy `0x476F44b11F5C942c58f4c8E3d0300E5710743585`, recording real block-timestamp latency.
   - Verifies Victim 4's drain reverts with `SpenderIsQuarantined`.
   - Executes a real post-quarantine swap on `verifiedRouter` proving legitimate protocol flows stay 100% live.

3. **King's Advicer Pre-Submit Kill-Switch Checklist:**
   - [ ] Live `deployments.json` committed with clickable `sepolia.basescan.org` & `lasna.reactscan.net` tx links in `README.md`.
   - [ ] `< 3 min` demo video showing the live `/demo` replay + real Basescan/Reactscan tx hashes within the first 15 seconds.
   - [ ] Clean git history (`>= 5` atomic commits) pushed to `https://github.com/GreatSage-dev/Titan` with MIT `LICENSE` file.
   - [ ] Zero private keys or `.env` files committed.
