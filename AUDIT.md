# Titan — King's Court Second-Pass Staff-Engineer Audit (`AUDIT.md`)

Audit performed against Reactive Omni Buildathon official rubric (`Execution`, `Integration`, `Usefulness`, `Craft`) and live on-chain Reactive Lasna (`5318007`) / Base Sepolia (`84532`) infrastructure.

## Verified On-Chain Reactive Omni Testnet Infrastructure (`origins-destinations-testnet-omni.js`)
- **Reactive Lasna Omni System Contract (`0x8888888888888888888888888888888888888888`):** Verified live on `https://lasna-rpc.rnk.dev/` (`Chain ID 5318007`) and confirmed as the official Omni address (replacing legacy `0x000...fffFfF`).
- **Base Sepolia Omni Callback Proxy (`0x476F44b11F5C942c58f4c8E3d0300E5710743585`):** Verified live on `https://sepolia.base.org` (`Chain ID 84532`, `438` bytes proxy bytecode).
- **Unichain Sepolia Omni Callback Proxy (`0x775c9B990ADe401060B78D0e98684eEf8d2466C1`):** Confirmed from official `origins-destinations-testnet-omni.js` (`Chain ID 1301`).
- **Base Sepolia `lREACT` Faucet (`0x2afaFD298b23b62760711756088F75B7409f5967`):** Verified live (`3,070` bytes bytecode).

## Findings & Fixes Applied

| ID | Category | Finding (Before Fix) | Fix Applied | Regression Test |
| :---: | :---: | :--- | :--- | :--- |
| **B1** | Settlement / Reactive | `TitanRouterVault` and `TitanReactiveBrain` did not implement Reactive Network's `IPayer` (`pay(uint256)`) and `coverDebt()` methods, which would cause live Reactive callback settlement to revert. | Implemented `IPayer` (`pay`, `coverDebt`) and `receive()` on both contracts (`TitanInterfaces.sol`, `TitanRouterVault.sol`, `TitanReactiveBrain.sol`). | `AUDIT REGRESSION (B1/S1)` in `test/titan.test.js` |
| **S1** | Security / Accounting | `TitanRouterVault` mixed constructor ETH and `receive()` ETH with user deposit balances, risking callback fee payments draining user funds. | Segregated `callbackReserve` from `totalUserDeposits` / `balances[user]`; `pay()` and `coverDebt()` strictly revert with `InsufficientCallbackReserve` if overdrawn. | `AUDIT REGRESSION (B1/S1)` in `test/titan.test.js` |
| **S2** | Security / Auth | Unauthorized actors could attempt to spoof `quarantineSpender()` or `pay()`. | Enforced `onlyCallbackProxy(rvmId)` checking both `msg.sender == callbackProxy` and `rvmId == authorizedRvmId`, plus `onlyOwner` on `subscribeOrigin()` and `releaseQuarantine()`. | `SECURITY` & `AUDIT REGRESSION` tests in `test/titan.test.js` |
| **M1** | Submission Gate | DoraHacks `Execution` criterion is a hard gate: *"entries without functional execution (reactive tx + callbacks on-chain) are not scored further."* | Built `scripts/deploy-live.mjs` pre-wired to verified Lasna (`5318007`) + Base Sepolia (`84532`) addresses. **OPEN ACTION BEFORE SUBMIT:** Run `PRIVATE_KEY=... npm run deploy:live` and paste real Basescan + Reactscan tx hashes into `README.md`. | Pending live funded wallet |
