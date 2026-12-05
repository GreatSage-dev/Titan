export const TitanRouterVaultAbi = [{"inputs":[{"internalType":"address","name":"_callbackProxy","type":"address"},{"internalType":"address","name":"_authorizedCallbackSender","type":"address"}],"stateMutability":"payable","type":"constructor"},{"inputs":[],"name":"InsufficientBalance","type":"error"},{"inputs":[],"name":"InsufficientCallbackReserve","type":"error"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"int256","name":"score","type":"int256"}],"name":"SpenderIsQuarantined","type":"error"},{"inputs":[{"internalType":"address","name":"actual","type":"address"},{"internalType":"address","name":"expected","type":"address"}],"name":"UnauthorizedCallbackSender","type":"error"},{"inputs":[],"name":"UnauthorizedCaller","type":"error"},{"inputs":[],"name":"ZeroAmount","type":"error"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"proxy","type":"address"},{"indexed":false,"internalType":"uint256","name":"amount","type":"uint256"}],"name":"CallbackFeePaid","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"funder","type":"address"},{"indexed":false,"internalType":"uint256","name":"amount","type":"uint256"}],"name":"CallbackReserveFunded","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"victim","type":"address"},{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":false,"internalType":"uint256","name":"savedAmount","type":"uint256"}],"name":"DrainBlocked","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"user","type":"address"},{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":false,"internalType":"uint256","name":"amount","type":"uint256"},{"indexed":false,"internalType":"bool","name":"isVerifiedSpender","type":"bool"},{"indexed":false,"internalType":"uint256","name":"timestamp","type":"uint256"}],"name":"FlowExecuted","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":false,"internalType":"int256","name":"riskScore","type":"int256"},{"indexed":false,"internalType":"uint256","name":"uniqueVictims","type":"uint256"},{"indexed":false,"internalType":"uint256","name":"timestamp","type":"uint256"}],"name":"SpenderQuarantined","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"spender","type":"address"}],"name":"SpenderReleased","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":false,"internalType":"bool","name":"verified","type":"bool"}],"name":"VerifiedSpenderSet","type":"event"},{"inputs":[],"name":"authorizedCallbackSender","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"balances","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"callbackProxy","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"callbackReserve","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"coverDebt","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"deposit","outputs":[],"stateMutability":"payable","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"executeFlow","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"fundCallbackReserve","outputs":[],"stateMutability":"payable","type":"function"},{"inputs":[],"name":"owner","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"pay","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"quarantineScore","outputs":[{"internalType":"int256","name":"","type":"int256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"callbackSender_","type":"address"},{"internalType":"address","name":"spender","type":"address"},{"internalType":"int256","name":"riskScore","type":"int256"},{"internalType":"uint256","name":"uniqueVictims","type":"uint256"}],"name":"quarantineSpender","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"quarantineTimestamp","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"quarantinedSpenders","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"}],"name":"releaseQuarantine","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"bool","name":"verified","type":"bool"}],"name":"setVerifiedSpender","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"totalBlockedDrains","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalNormalFlows","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalSavedAmount","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalUserDeposits","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"verifiedSpenders","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"withdraw","outputs":[],"stateMutability":"nonpayable","type":"function"},{"stateMutability":"payable","type":"receive"}];
export const TitanReactiveBrainAbi = [{"inputs":[{"internalType":"address","name":"_systemContract","type":"address"}],"stateMutability":"payable","type":"constructor"},{"inputs":[],"name":"InsufficientFunds","type":"error"},{"inputs":[],"name":"UnauthorizedCaller","type":"error"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"chain_id","type":"uint256"},{"indexed":true,"internalType":"address","name":"_contract","type":"address"},{"indexed":true,"internalType":"uint64","name":"gas_limit","type":"uint64"},{"indexed":false,"internalType":"bytes","name":"payload","type":"bytes"}],"name":"Callback","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":true,"internalType":"address","name":"user","type":"address"},{"indexed":false,"internalType":"uint256","name":"uniqueVictims","type":"uint256"},{"indexed":false,"internalType":"int256","name":"riskScore","type":"int256"},{"indexed":false,"internalType":"bool","name":"quarantined","type":"bool"}],"name":"FlowScored","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"spender","type":"address"}],"name":"QuarantineReset","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"chainId","type":"uint256"},{"indexed":true,"internalType":"address","name":"originContract","type":"address"},{"indexed":false,"internalType":"uint256","name":"topic0","type":"uint256"}],"name":"Subscribed","type":"event"},{"inputs":[],"name":"CALLBACK_GAS_LIMIT","outputs":[{"internalType":"uint64","name":"","type":"uint64"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"FLOW_EXECUTED_TOPIC_0","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"MAX_OUTFLOW_NORM","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"REACTIVE_IGNORE","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"RISK_THRESHOLD","outputs":[{"internalType":"int256","name":"","type":"int256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"WINDOW_SECONDS","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"int256","name":"x0","type":"int256"},{"internalType":"int256","name":"x1","type":"int256"},{"internalType":"int256","name":"x2","type":"int256"},{"internalType":"int256","name":"x3","type":"int256"}],"name":"_scoreMLP","outputs":[{"internalType":"int256","name":"score","type":"int256"},{"internalType":"int256[6]","name":"hidden","type":"int256[6]"}],"stateMutability":"pure","type":"function"},{"inputs":[{"internalType":"uint256","name":"_originChainId","type":"uint256"},{"internalType":"address","name":"_originVault","type":"address"},{"internalType":"uint256[]","name":"_destChainIds","type":"uint256[]"},{"internalType":"address[]","name":"_destVaults","type":"address[]"},{"internalType":"bool","name":"_subscribeNow","type":"bool"}],"name":"configureAndSubscribe","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"coverDebt","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"destinationChainIds","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"destinationVaults","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"uint256","name":"uniqueVictims","type":"uint256"},{"internalType":"uint256","name":"totalOutflowWei","type":"uint256"},{"internalType":"bool","name":"isVerifiedSpender","type":"bool"},{"internalType":"uint256","name":"deltaSeconds","type":"uint256"}],"name":"inspectScore","outputs":[{"internalType":"int256","name":"score","type":"int256"},{"internalType":"int256[6]","name":"hidden","type":"int256[6]"}],"stateMutability":"pure","type":"function"},{"inputs":[],"name":"originChainId","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"originVault","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"owner","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"pay","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"components":[{"internalType":"uint256","name":"chain_id","type":"uint256"},{"internalType":"address","name":"_contract","type":"address"},{"internalType":"uint256","name":"topic_0","type":"uint256"},{"internalType":"uint256","name":"topic_1","type":"uint256"},{"internalType":"uint256","name":"topic_2","type":"uint256"},{"internalType":"uint256","name":"topic_3","type":"uint256"},{"internalType":"bytes","name":"data","type":"bytes"},{"internalType":"uint256","name":"block_number","type":"uint256"},{"internalType":"uint256","name":"op_code","type":"uint256"},{"internalType":"uint256","name":"block_hash","type":"uint256"},{"internalType":"uint256","name":"tx_hash","type":"uint256"},{"internalType":"uint256","name":"log_index","type":"uint256"}],"internalType":"struct LogRecord","name":"log","type":"tuple"}],"name":"react","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"}],"name":"resetSpenderState","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"},{"internalType":"uint256","name":"","type":"uint256"},{"internalType":"address","name":"","type":"address"}],"name":"seenInEpoch","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"spenderStats","outputs":[{"internalType":"uint256","name":"windowStart","type":"uint256"},{"internalType":"uint256","name":"lastEventTime","type":"uint256"},{"internalType":"uint256","name":"uniqueVictimCount","type":"uint256"},{"internalType":"uint256","name":"totalOutflow","type":"uint256"},{"internalType":"uint256","name":"windowEpoch","type":"uint256"},{"internalType":"bool","name":"quarantined","type":"bool"},{"internalType":"int256","name":"lastRiskScore","type":"int256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"systemContract","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalEvaluations","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalQuarantinesDispatched","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"stateMutability":"payable","type":"receive"}];
export const bundledDeployments = {
  "deployedAt": "2026-12-05T15:41:55.765Z",
  "deployer": "0x5c7e87832cF8a5c2e5477261b4495bEa63f2e6b1",
  "baseSepolia": {
    "chainId": 84532,
    "rpc": "https://sepolia.base.org",
    "callbackProxy": "0x476F44b11F5C942c58f4c8E3d0300E5710743585",
    "titanRouterVault": "0xc867bc98E13caA891a77a5D5b07f197C2c09499c",
    "explorer": "https://sepolia.basescan.org/address/0xc867bc98E13caA891a77a5D5b07f197C2c09499c"
  },
  "reactiveLasna": {
    "chainId": 5318007,
    "rpc": "https://lasna-rpc.rnk.dev/",
    "systemContract": "0x8888888888888888888888888888888888888888",
    "titanReactiveBrain": "0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11",
    "subscribeTxHash": "0xe2a4fffb8f99b5603f08a62995e7ed254cdbbdac86a7fc640aa04592ad098d3b",
    "explorer": "https://lasna.reactscan.net/address/0x72E3D902f8bc7FB5C8e79ED201d9bb0F1Ecf3A11"
  },
  "liveProof": {
    "verifiedAt": "2026-12-05T15:44:10.629Z",
    "roundsTarget": 3,
    "roundsPassed": 3,
    "medianLatencySeconds": 1,
    "verifiedRouter": "0x912b0A8AC74C1310070e95ea94F3bfad6358CBB3",
    "routerRemainedActive": true,
    "solvencyInvariantPassed": true,
    "lasnaTotalEvaluations": 15,
    "lasnaTotalQuarantinesDispatched": 3,
    "rounds": [
      {
        "round": 1,
        "rogueSpender": "0x6691876da4Bf7355031Ee86E787D38a01BA3EEE4",
        "preSwapTx": "0x484a7300aa5541b8bd0ad8518973d29922bd553201a0abb021e9b79655236fe4",
        "drainTxs": [
          {
            "victim": "0x9b36adf397450b3c80C81550586ee3D5046A488e",
            "txHash": "0x0304a4901aff753ae6f992c34278f33954b56fd07b456b6bae44e10d3c86963e",
            "block": 67817525,
            "ts": 1796485373
          },
          {
            "victim": "0x6f7D78AC0A038DdC43CaFe143E48440e262350Ea",
            "txHash": "0x5982137e540ad396b7c65088c077c7dbbe1583ac63808235c575fcfbf6958202",
            "block": 67817541,
            "ts": 1796485377
          },
          {
            "victim": "0x3d6b3b4282Cd4D683F1B0DC0d468C8f128d0690a",
            "txHash": "0x04fca1982ce152365a18b2cdf6d8647cae01e706ce1cec1024cd6435fcbe6ec6",
            "block": 67817560,
            "ts": 1796485380
          }
        ],
        "quarantined": true,
        "quarantineTxHash": "0x1f354765c8c4bbbfdddc9abd42a2071218d3a1543977ce5beaccc7378e63a698",
        "measuredLatencySeconds": 2,
        "victim4Blocked": true,
        "postSwapTx": "0x64a57f048bb95d25cb2a575e588fc80d46a323c485b766b0f1bda6e8026d2207",
        "lasnaMlpScore": 1000,
        "lasnaUniqueVictims": 3
      },
      {
        "round": 2,
        "rogueSpender": "0x51085FDEAf62c0c5A8833f97581B3D35cd4E8C93",
        "preSwapTx": "0x959130857f5759173905d1f98fdc78add6e9e117575755b5d7862f3a1e0f7db4",
        "drainTxs": [
          {
            "victim": "0x9b36adf397450b3c80C81550586ee3D5046A488e",
            "txHash": "0x184ed6fc520aa2726d01844441b6ca4cd284c9c0bf73b56fd5d3cb86e7a82dfa",
            "block": 67817681,
            "ts": 1796485405
          },
          {
            "victim": "0x6f7D78AC0A038DdC43CaFe143E48440e262350Ea",
            "txHash": "0xca4f0654da24f62fc410caf40d5d15633edde79026bf54d2f07ee91a92baeba7",
            "block": 67817696,
            "ts": 1796485408
          },
          {
            "victim": "0x3d6b3b4282Cd4D683F1B0DC0d468C8f128d0690a",
            "txHash": "0x3517e4afc20dd23d4afc4a623aa19b9a05df66bfab57623bd687c6fe95cf6075",
            "block": 67817707,
            "ts": 1796485410
          }
        ],
        "quarantined": true,
        "quarantineTxHash": "0xdabd5ba2c5cd4845193a711a5ac88fee3ecc7273c4b8e381dea94e3572c0c566",
        "measuredLatencySeconds": 1,
        "victim4Blocked": true,
        "postSwapTx": "0xa0faaf15a7ccd0b9d4e89a747f5f99c7f458d8b56977e02e04fa34da81112f2d",
        "lasnaMlpScore": 1000,
        "lasnaUniqueVictims": 3
      },
      {
        "round": 3,
        "rogueSpender": "0x13b6d42c1dE2595b26755fc2f63d26c4ce4d37DD",
        "preSwapTx": "0x6353bbc392e488ac2e49b3163fc4b1fdeb31af02caf0caecc4ff8cd451145e63",
        "drainTxs": [
          {
            "victim": "0x9b36adf397450b3c80C81550586ee3D5046A488e",
            "txHash": "0x20fb9a38e3434f1e75b613bd45066f3c896ab18873c8865c9c98d4213111ca8f",
            "block": 67817780,
            "ts": 1796485424
          },
          {
            "victim": "0x6f7D78AC0A038DdC43CaFe143E48440e262350Ea",
            "txHash": "0xed78abdfdf832a5b0870a9a78af782c94f24ad060fa287c9acbbcf79af1fba90",
            "block": 67817802,
            "ts": 1796485429
          },
          {
            "victim": "0x3d6b3b4282Cd4D683F1B0DC0d468C8f128d0690a",
            "txHash": "0x8db81318c07125d3f859881a49a80a15d613ed2e8ff8ee8a70f13184597cd9df",
            "block": 67817817,
            "ts": 1796485432
          }
        ],
        "quarantined": true,
        "quarantineTxHash": "0xa16b3365d236354afe584fba9ce089280011786c990bd8a0b8c101c0cd7c4f91",
        "measuredLatencySeconds": 1,
        "victim4Blocked": true,
        "postSwapTx": "0x5eb223422c0295f26915454c66ce1509fa4d4551dccd54cc73b5a6b95fc3b90b",
        "lasnaMlpScore": 1000,
        "lasnaUniqueVictims": 3
      }
    ]
  }
};
