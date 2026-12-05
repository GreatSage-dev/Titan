const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Titan — Cross-Chain Frontend Supply-Chain Immune System", function () {
  let owner, callbackProxy, user1, user2, user3, user4, user5, verifiedRouter, rogueSpender;
  let baseVault, unichainVault, brain, brainAddr;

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

    for (const cb of callbacks) {
      const targetVault =
        cb.chainId === BASE_SEPOLIA_CHAIN_ID ? baseVault : unichainVault;
      const decoded = targetVault.interface.decodeFunctionData(
        "quarantineSpender",
        cb.payload
      );
      // Reactive Omni overwrites arg[0] with the Reactive Contract address (brainAddr)
      await targetVault
        .connect(callbackProxy)
        .quarantineSpender(brainAddr, decoded[1], decoded[2], decoded[3]);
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

    // 1. Deploy TitanReactiveBrain first
    const Brain = await ethers.getContractFactory("TitanReactiveBrain");
    brain = await Brain.deploy(ethers.ZeroAddress);
    await brain.waitForDeployment();
    brainAddr = await brain.getAddress();

    // 2. Deploy Vaults authorizing brainAddr as callbackSender_
    const Vault = await ethers.getContractFactory("TitanRouterVault");
    baseVault = await Vault.deploy(callbackProxy.address, brainAddr);
    unichainVault = await Vault.deploy(callbackProxy.address, brainAddr);
    await baseVault.waitForDeployment();
    await unichainVault.waitForDeployment();

    await baseVault.setVerifiedSpender(verifiedRouter.address, true);
    await unichainVault.setVerifiedSpender(verifiedRouter.address, true);

    // 3. Configure origin and destinations on Brain
    await brain.configureAndSubscribe(
      BASE_SEPOLIA_CHAIN_ID,
      await baseVault.getAddress(),
      [BASE_SEPOLIA_CHAIN_ID, UNICHAIN_SEPOLIA_CHAIN_ID],
      [await baseVault.getAddress(), await unichainVault.getAddress()],
      false
    );

    for (const u of [user1, user2, user3, user4, user5]) {
      await baseVault.connect(u).deposit({ value: ethers.parseEther("5.0") });
      await unichainVault.connect(u).deposit({ value: ethers.parseEther("5.0") });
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
    const tx1 = await baseVault.connect(user1).executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    expect((await relayFlowLogsToBrain(await tx1.wait())).length).to.equal(0);

    const tx2 = await baseVault.connect(user2).executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    expect((await relayFlowLogsToBrain(await tx2.wait())).length).to.equal(0);

    const tx3 = await baseVault.connect(user3).executeFlow(rogueSpender.address, ethers.parseEther("0.4"));
    const callbacks = await relayFlowLogsToBrain(await tx3.wait());

    expect(callbacks.length).to.equal(2);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);
    expect(await unichainVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);

    const stats = await brain.spenderStats(rogueSpender.address);
    expect(Number(stats.lastRiskScore)).to.be.gte(700);
    expect(stats.uniqueVictimCount).to.equal(3n);

    let revertedBase = false;
    try {
      await baseVault.connect(user4).executeFlow(rogueSpender.address, ethers.parseEther("1.5"));
    } catch (e) {
      revertedBase = e.message.includes("SpenderIsQuarantined");
    }
    expect(revertedBase).to.equal(true);

    let revertedUnichain = false;
    try {
      await unichainVault.connect(user4).executeFlow(rogueSpender.address, ethers.parseEther("1.5"));
    } catch (e) {
      revertedUnichain = e.message.includes("SpenderIsQuarantined");
    }
    expect(revertedUnichain).to.equal(true);

    // 50/50 Accelerator proof: normal swap on verifiedRouter still succeeds uninterrupted
    const tx5 = await baseVault.connect(user5).executeFlow(verifiedRouter.address, ethers.parseEther("0.5"));
    await tx5.wait();
    expect(await baseVault.balances(user5.address)).to.equal(ethers.parseEther("4.5"));
  });

  it("ANTI-SYBIL: Single wallet sending 5 txs to unverified address does NOT falsely trigger multi-victim quarantine", async function () {
    for (let i = 0; i < 5; i++) {
      const tx = await baseVault.connect(user1).executeFlow(rogueSpender.address, ethers.parseEther("0.3"));
      const callbacks = await relayFlowLogsToBrain(await tx.wait());
      expect(callbacks.length).to.equal(0);
    }
    const stats = await brain.spenderStats(rogueSpender.address);
    expect(stats.uniqueVictimCount).to.equal(1n);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(false);
  });

  it("WINDOW EPOCH ROLLOVER: 2 victims then >30s idle gap resets epoch so 3rd distant tx does NOT false-positive", async function () {
    const t1 = await baseVault.connect(user1).executeFlow(rogueSpender.address, ethers.parseEther("0.2"));
    await relayFlowLogsToBrain(await t1.wait());
    const t2 = await baseVault.connect(user2).executeFlow(rogueSpender.address, ethers.parseEther("0.2"));
    await relayFlowLogsToBrain(await t2.wait());

    // Advance block timestamp past 30-second sliding window
    await ethers.provider.send("evm_increaseTime", [35]);
    await ethers.provider.send("evm_mine", []);

    const t3 = await baseVault.connect(user3).executeFlow(rogueSpender.address, ethers.parseEther("0.2"));
    const cbs = await relayFlowLogsToBrain(await t3.wait());
    expect(cbs.length).to.equal(0);

    const stats = await brain.spenderStats(rogueSpender.address);
    expect(stats.windowEpoch).to.equal(2n);
    expect(stats.uniqueVictimCount).to.equal(1n);
  });

  it("SECURITY: Rejects unauthorized callers, wrong callbackSender_, and verifies owner release + withdraw", async function () {
    let blockedProxy = false;
    try {
      await baseVault.connect(user1).quarantineSpender(brainAddr, rogueSpender.address, 950, 3);
    } catch (e) {
      blockedProxy = e.message.includes("UnauthorizedCaller");
    }
    expect(blockedProxy).to.equal(true);

    let blockedSender = false;
    try {
      await baseVault.connect(callbackProxy).quarantineSpender(user1.address, rogueSpender.address, 950, 3);
    } catch (e) {
      blockedSender = e.message.includes("UnauthorizedCallbackSender");
    }
    expect(blockedSender).to.equal(true);

    await baseVault.connect(callbackProxy).quarantineSpender(brainAddr, rogueSpender.address, 950, 3);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);

    await baseVault.connect(owner).releaseQuarantine(rogueSpender.address);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(false);

    // User withdrawal checks solvency & zero user lockup
    const before = await baseVault.balances(user1.address);
    await baseVault.connect(user1).withdraw(ethers.parseEther("1.0"));
    expect(await baseVault.balances(user1.address)).to.equal(before - ethers.parseEther("1.0"));
  });

  it("SYSTEM AUTH: Enforces onlySystem when systemContract != address(0)", async function () {
    const Brain = await ethers.getContractFactory("TitanReactiveBrain");
    const strictBrain = await Brain.deploy(callbackProxy.address); // callbackProxy acts as mock SYSTEM
    await strictBrain.waitForDeployment();

    const dummyLog = {
      chain_id: BASE_SEPOLIA_CHAIN_ID,
      _contract: await baseVault.getAddress(),
      topic_0: await strictBrain.FLOW_EXECUTED_TOPIC_0(),
      topic_1: 0n,
      topic_2: 0n,
      topic_3: 0n,
      data: "0x",
      block_number: 1n,
      op_code: 3n,
      block_hash: 0n,
      tx_hash: 0n,
      log_index: 0n,
    };

    let blockedNonSystem = false;
    try {
      await strictBrain.connect(user1).react(dummyLog);
    } catch (e) {
      blockedNonSystem = e.message.includes("UnauthorizedCaller");
    }
    expect(blockedNonSystem).to.equal(true);
  });

  it("MLP INSPECTION: Verified neuron activations cleanly separate normal traffic from supply-chain drain", async function () {
    const [normalScore] = await brain.inspectScore(5, ethers.parseEther("5.0"), true, 1);
    const [singleUserScore] = await brain.inspectScore(1, ethers.parseEther("0.5"), false, 2);
    const [drainScore, hidden] = await brain.inspectScore(3, ethers.parseEther("1.2"), false, 2);

    expect(Number(normalScore)).to.be.lt(400);
    expect(Number(singleUserScore)).to.be.lt(650);
    expect(Number(drainScore)).to.be.gte(700);
    expect(Number(hidden[0])).to.be.gt(0);
  });

  it("AUDIT REGRESSION (B1/S1): Callback Proxy fee pay() draws ONLY from segregated callbackReserve, never user deposits", async function () {
    await baseVault.connect(owner).fundCallbackReserve({ value: ethers.parseEther("0.05") });
    expect(await baseVault.callbackReserve()).to.equal(ethers.parseEther("0.05"));

    await baseVault.connect(callbackProxy).pay(ethers.parseEther("0.01"));
    expect(await baseVault.callbackReserve()).to.equal(ethers.parseEther("0.04"));

    let blockedOverdraw = false;
    try {
      await baseVault.connect(callbackProxy).pay(ethers.parseEther("0.1"));
    } catch (e) {
      blockedOverdraw = e.message.includes("InsufficientCallbackReserve");
    }
    expect(blockedOverdraw).to.equal(true);

    let blockedCaller = false;
    try {
      await baseVault.connect(user1).pay(ethers.parseEther("0.01"));
    } catch (e) {
      blockedCaller = e.message.includes("UnauthorizedCaller");
    }
    expect(blockedCaller).to.equal(true);
  });

  it("PROPERTY / FUZZ INVARIANT (100 Flows): Vault solvency & verified-router 0% false-quarantine hold under randomized mixed traffic", async function () {
    await baseVault.connect(owner).fundCallbackReserve({ value: ethers.parseEther("0.2") });
    const signers = [user1, user2, user3, user4, user5];
    // Deterministic LCG PRNG for reproducible fuzzing
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed;
    };

    for (let i = 0; i < 100; i++) {
      const actor = signers[nextRand() % signers.length];
      const useRogue = nextRand() % 5 === 0; // 20% attack traffic, 80% normal router traffic
      const spender = useRogue ? rogueSpender.address : verifiedRouter.address;
      const amt = ethers.parseEther("0.05");

      if (await baseVault.quarantinedSpenders(spender)) {
        // Once quarantined, rogueSpender MUST revert cleanly while verifiedRouter MUST keep settling
        expect(spender).to.equal(rogueSpender.address);
        let didRevert = false;
        try {
          await baseVault.connect(actor).executeFlow(spender, amt);
        } catch (e) {
          didRevert = e.message.includes("SpenderIsQuarantined");
        }
        expect(didRevert).to.equal(true);
      } else {
        const tx = await baseVault.connect(actor).executeFlow(spender, amt);
        await relayFlowLogsToBrain(await tx.wait());
      }
    }

    // Core accounting invariant: contract ETH balance always >= user deposits + callback reserve
    const vaultEth = await ethers.provider.getBalance(await baseVault.getAddress());
    const userDep = await baseVault.totalUserDeposits();
    const cbRes = await baseVault.callbackReserve();
    expect(vaultEth >= userDep + cbRes).to.equal(true);

    // Verified router NEVER quarantined across 80+ randomized flows; rogueSpender WAS quarantined
    expect(await baseVault.quarantinedSpenders(verifiedRouter.address)).to.equal(false);
    expect(await baseVault.quarantinedSpenders(rogueSpender.address)).to.equal(true);
  });
});
