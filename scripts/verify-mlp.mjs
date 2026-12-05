import hre from "hardhat";
const { ethers } = hre;

async function main() {
  const Brain = await ethers.getContractFactory("TitanReactiveBrain");
  const dummy = "0x0000000000000000000000000000000000000001";
  const brain = await Brain.deploy(
    ethers.ZeroAddress,
    84532,
    dummy,
    [84532, 1301],
    [dummy, dummy],
    false
  );
  await brain.waitForDeployment();

  const cases = [];

  // 50 legitimate verified-router burst cases (should NEVER trigger)
  for (let i = 0; i < 50; i++) {
    cases.push({
      label: "verified_router",
      expectedQuarantine: false,
      victims: 1 + (i % 6),
      outflow: ethers.parseEther((0.2 + (i % 10) * 0.4).toFixed(2)),
      verified: true,
      dt: 1 + (i % 5),
    });
  }

  // 50 single-user unverified transfers / Sybil retries (should NEVER trigger)
  for (let i = 0; i < 50; i++) {
    cases.push({
      label: "single_user_unverified",
      expectedQuarantine: false,
      victims: 1,
      outflow: ethers.parseEther((0.1 + (i % 8) * 0.25).toFixed(2)),
      verified: false,
      dt: 1 + (i % 10),
    });
  }

  // 50 slow 2-user unverified transfers (below 3-victim threshold)
  for (let i = 0; i < 50; i++) {
    cases.push({
      label: "two_user_unverified",
      expectedQuarantine: false,
      victims: 2,
      outflow: ethers.parseEther((0.2 + (i % 4) * 0.1).toFixed(2)),
      verified: false,
      dt: 8 + (i % 7),
    });
  }

  // 50 hijacked-frontend supply-chain drains (3-6 distinct victims, unverified spender, fast burst)
  for (let i = 0; i < 50; i++) {
    cases.push({
      label: "frontend_supply_chain_drain",
      expectedQuarantine: true,
      victims: 3 + (i % 4),
      outflow: ethers.parseEther((0.6 + (i % 6) * 0.3).toFixed(2)),
      verified: false,
      dt: 1 + (i % 5),
    });
  }

  let tp = 0, tn = 0, fp = 0, fn = 0;
  for (const c of cases) {
    const [score] = await brain.inspectScore(c.victims, c.outflow, c.verified, c.dt);
    const predicted = !c.verified && c.victims >= 3 && Number(score) >= 700;
    if (predicted && c.expectedQuarantine) tp++;
    else if (!predicted && !c.expectedQuarantine) tn++;
    else if (predicted && !c.expectedQuarantine) fp++;
    else fn++;
  }

  const total = cases.length;
  const accuracy = (((tp + tn) / total) * 100).toFixed(2);
  console.log(
    JSON.stringify(
      {
        contract: "TitanReactiveBrain (4->6->1 Quantized Integer MLP in react())",
        totalCases: total,
        truePositives: tp,
        trueNegatives: tn,
        falsePositives: fp,
        falseNegatives: fn,
        accuracyPercent: Number(accuracy),
      },
      null,
      2
    )
  );

  if (fp !== 0 || fn !== 0) {
    console.error("MLP verification failed: non-zero FP/FN");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
