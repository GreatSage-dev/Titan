const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Titan — Cross-Chain Frontend Supply-Chain Immune System", function () {
  let owner, callbackProxy, user1, user2, user3, user4, user5, verifiedRouter, rogueSpender;
  let baseVault, unichainVault, brain;

  const BASE_SEPOLIA_CHAIN_ID = 84532n;
  const UNICHAIN_SEPOLIA_CHAIN_ID = 1301n;

  async function relayFlowLogsToBrain(txReceipt) {
    const flowTopic = await brain.FLOW_EXECUTED_TOPIC_0();
    const callbacks = [];

    for (const log of txReceipt.logs) {
      if (log.topics[0] && BigInt(log.topics[0]) === flowTopic) {
        const logRecord = {
          chain_id: BASE_SEPOLIA_CHAIN_ID,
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

        const reactTx = await brain.react(logRecord);
        const reactReceipt = await reactTx.wait();

        for (const rLog of reactReceipt.logs) {
          try {
            const parsed = brain.interface.parseLog(rLog);
            if (parsed && parsed.name === "Callback") {
              callbacks.push({
                chainId: parsed.args.chain_id,
                target: parsed.args._contract,
                gasLimit: parsed.args.gas_limit,
                payload: parsed.args.payload,
              });
            }
          } catch (_) {}
        }
      }
    }

    // Deliver emitted cross-chain callbacks via the authenticated Callback Proxy
    for (const cb of callbacks) {
      const targetVault =
        cb.chainId === BASE_SEPOLIA_CHAIN_ID ? baseVault : unichainVault;
      const decoded = targetVault.interface.decodeFunctionData(
        "quarantineSpender",
        cb.payload
      );
      // Reactive Network overwrites arg[0] with deployer/RVM ID
      await targetVault
        .connect(callbackProxy)
        .quarantineSpender(owner.address, decoded[1], decoded[2], decoded[3]);
    }

    return callbacks;
  }

  beforeEach(async function () {
    [
      owner,
      callbackProxy,
      user1,
      user2,
      user3,
      user4,
      user5,
      verifiedRouter,
      rogueSpender,
    ] = await ethers.getSigners();

    const Vault = await ethers.getContractFactory("TitanRouterVault");
    baseVault = await Vault.deploy(callbackProxy.address, owner.address);
    unichainVault = await Vault.deploy(callbackProxy.address, owner.address);

    await baseVault.setVerifiedSpender(verifiedRouter.address, true);
    await unichainVault.setVerifiedSpender(verifiedRouter.address, true);

    const Brain = await ethers.getContractFactory("TitanReactiveBrain");
    brain = await Brain.deploy(
      ethers.ZeroAddress, // local test mode (autoSubscribe = false)
      BASE_SEPOLIA_CHAIN_ID,
      await baseVault.getAddress(),
      [BASE_SEPOLIA_CHAIN_ID, UNICHAIN_SEPOLIA_CHAIN_ID],
      [await baseVault.getAddress(), await unichainVault.getAddress()],
      false
    );

    // Fund 5 users on Base Sepolia vault
    for (const u of [user1, user2, user3, user4, user5]) {
      await baseVault.connect(u).deposit({ value: ethers.parseEther("2.0") });
      await unichainVault.connect(u).deposit({ value: ethers.parseEther("2.0") });
    }
  });

  it("50% ACCELERATOR: Allows high-volume multi-user swaps on verified router with ZERO false quarantines", async function () {
    for (const u of [user1, user2, user3, user4, user5]) {
      const tx = await baseVault
        .connect(u)
        .executeFlow(verifiedRouter.address, ethers.parseEther("0.5"));
      const callbacks = await relayFlowLogsToBrain(await tx.wait());
      expect(callbacks.length).to.equal(0);
    }

    expect(await baseVault.quarantinedSpenders(verifiedRouter.address)).to.equal(false);
    expect(await unichainVault.quarantinedSpenders(verifiedRouter.address)).to.equal(false);
    expect(await baseVault.totalNormalFlows()).to.equal(5n);

    const stats = await brain.spenderStats(verifiedRouter.address);
    expect(Number(stats.lastRiskScore)).to.be.lt(700);
  });

  it("50% SURGICAL BRAKE (DebugBear Polymarket Replay): Quarantines rogue spender across BOTH chains on 3rd victim while keeping normal router 100% LIVE", async function () {
    // Victims 1 and 2 get tricked by hijacked frontend script -> rogue spender
    const tx1 = await baseVault
      .connect(user1)
      .executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    expect((await relayFlowLogsToBrain(await tx1.wait())).length).to.equal(0);

    const tx2 = await baseVault
      .connect(user2)
      .executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    expect((await relayFlowLogsToBrain(await tx2.wait())).length).to.equal(0);

    // Victim 3 hits rogue spender -> On-chain MLP crosses threshold >= 700 -> cross-chain quarantine fires!
    const tx3 = await baseVault
      .connect(user3)
      .executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    const callbacks = await relayFlowLogsToBrain(await tx3.wait());

    expect(callbacks.length).to.equal(2); // Base Sepolia + Unichain Sepolia
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);
    expect(await unichainVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);

    const stats = await brain.spenderStats(rogueSpender.address);
    expect(Number(stats.lastRiskScore)).to.be.gte(700);
    expect(stats.uniqueVictimCount).to.equal(3n);

    // Victim 4's drain on Base Sepolia AND Unichain Sepolia is IMMEDIATELY BLOCKED
    let revertedBase = false;
    try {
      await baseVault
        .connect(user4)
        .executeFlow(rogueSpender.address, ethers.parseEther("1.5"));
    } catch (e) {
      revertedBase = e.message.includes("SpenderIsQuarantined");
    }
    expect(revertedBase).to.equal(true);

    let revertedUnichain = false;
    try {
      await unichainVault
        .connect(user4)
        .executeFlow(rogueSpender.address, ethers.parseEther("1.5"));
    } catch (e) {
      revertedUnichain = e.message.includes("SpenderIsQuarantined");
    }
    expect(revertedUnichain).to.equal(true);

    // CRITICAL 50/50 PROOF: User 5's normal trade on verifiedRouter STILL SUCCEEDS UNINTERRUPTED!
    const tx5 = await baseVault
      .connect(user5)
      .executeFlow(verifiedRouter.address, ethers.parseEther("0.5"));
    await tx5.wait();
    expect(await baseVault.balances(user5.address)).to.equal(ethers.parseEther("1.5"));
  });

  it("ANTI-SYBIL: Single wallet sending 5 txs to unverified address does NOT falsely trigger multi-victim quarantine", async function () {
    for (let i = 0; i < 5; i++) {
      const tx = await baseVault
        .connect(user1)
        .executeFlow(rogueSpender.address, ethers.parseEther("0.3"));
      const callbacks = await relayFlowLogsToBrain(await tx.wait());
      expect(callbacks.length).to.equal(0);
    }

    const stats = await brain.spenderStats(rogueSpender.address);
    expect(stats.uniqueVictimCount).to.equal(1n);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(false);
  });

  it("SECURITY: Rejects unauthorized quarantine calls and wrong RVM IDs, allows owner recovery", async function () {
    let blockedProxy = false;
    try {
      await baseVault
        .connect(user1)
        .quarantineSpender(owner.address, rogueSpender.address, 950, 3);
    } catch (e) {
      blockedProxy = e.message.includes("UnauthorizedCaller");
    }
    expect(blockedProxy).to.equal(true);

    let blockedRvm = false;
    try {
      await baseVault
        .connect(callbackProxy)
        .quarantineSpender(user1.address, rogueSpender.address, 950, 3);
    } catch (e) {
      blockedRvm = e.message.includes("UnauthorizedRvm");
    }
    expect(blockedRvm).to.equal(true);

    // Valid callback then owner release
    await baseVault
      .connect(callbackProxy)
      .quarantineSpender(owner.address, rogueSpender.address, 950, 3);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);

    await baseVault.connect(owner).releaseQuarantine(rogueSpender.address);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(false);
  });

  it("MLP INSPECTION: Verified neuron activations cleanly separate normal traffic from supply-chain drain", async function () {
    const [normalScore] = await brain.inspectScore(
      5,
      ethers.parseEther("5.0"),
      true,
      1
    );
    const [singleUserScore] = await brain.inspectScore(
      1,
      ethers.parseEther("0.5"),
      false,
      2
    );
    const [drainScore, hidden] = await brain.inspectScore(
      3,
      ethers.parseEther("1.2"),
      false,
      2
    );

    expect(Number(normalScore)).to.be.lt(400);
    expect(Number(singleUserScore)).to.be.lt(650);
    expect(Number(drainScore)).to.be.gte(700);
    expect(Number(hidden[0])).to.be.gt(0);
  });

  it("AUDIT REGRESSION (B1/S1): Callback Proxy fee pay() draws ONLY from segregated callbackReserve, never user deposits", async function () {
    await baseVault.connect(owner).fundCallbackReserve({ value: ethers.parseEther("0.05") });
    expect(await baseVault.callbackReserve()).to.equal(ethers.parseEther("0.05"));

    // Callback Proxy settles 0.01 ETH callback fee from reserve
    await baseVault.connect(callbackProxy).pay(ethers.parseEther("0.01"));
    expect(await baseVault.callbackReserve()).to.equal(ethers.parseEther("0.04"));

    // Attempting to pull more than callbackReserve MUST revert even though users deposited 10 ETH
    let blockedOverdraw = false;
    try {
      await baseVault.connect(callbackProxy).pay(ethers.parseEther("0.1"));
    } catch (e) {
      blockedOverdraw = e.message.includes("InsufficientCallbackReserve");
    }
    expect(blockedOverdraw).to.equal(true);

    // Unauthorized caller cannot call pay()
    let blockedCaller = false;
    try {
      await baseVault.connect(user1).pay(ethers.parseEther("0.01"));
    } catch (e) {
      blockedCaller = e.message.includes("UnauthorizedCaller");
    }
    expect(blockedCaller).to.equal(true);
  });
});
