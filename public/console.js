const STORAGE_KEYS = {
  vault: "titan_console_vault_address",
  brain: "titan_console_brain_address",
  receipts: "titan_console_session_receipts",
};

const NEURON_META = [
  { label: "h0 · Multi-Victim Unverified", damper: false },
  { label: "h1 · Burst Speed Anomaly", damper: false },
  { label: "h2 · Outflow Velocity", damper: false },
  { label: "h3 · Verified Router Suppressor", damper: true },
  { label: "h4 · Single-Victim Noise Damper", damper: true },
  { label: "h5 · 3+ Victim Emergency Amp", damper: false },
];

const state = {
  config: null,
  vaultAddress: "",
  brainAddress: "",
  walletAddress: null,
  walletChainId: null,
  browserProvider: null,
  signer: null,
  baseReadProvider: null,
  lasnaReadProvider: null,
  vaultOwner: null,
  receipts: [],
  pollTimer: null,
  mlpDebounce: null,
};

function shortHex(hex) {
  if (!hex || hex.length < 14) return hex || "";
  return `${hex.slice(0, 6)}...${hex.slice(-4)}`;
}

function formatEth(wei) {
  try {
    const raw = window.ethers.formatEther(wei);
    const num = Number(raw);
    if (!Number.isFinite(num)) return `${raw} ETH`;
    return `${num.toFixed(num > 0 && num < 0.0001 ? 6 : 4)} ETH`;
  } catch {
    return "0.0000 ETH";
  }
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function baseExplorerUrl(path) {
  const base = state.config?.networks?.baseSepolia?.explorer || "https://sepolia.basescan.org";
  return `${base}${path}`;
}

function lasnaExplorerUrl(path) {
  const base = state.config?.networks?.reactiveLasna?.explorer || "https://lasna.reactscan.net";
  return `${base}${path}`;
}

function loadSavedReceipts() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.receipts);
    state.receipts = raw ? JSON.parse(raw) : [];
  } catch {
    state.receipts = [];
  }
}

function saveReceipts() {
  try {
    sessionStorage.setItem(STORAGE_KEYS.receipts, JSON.stringify(state.receipts.slice(0, 40)));
  } catch {
    // ignore storage quota issues
  }
}

function addReceipt(entry) {
  const now = new Date();
  const timeStr = now.toTimeString().slice(0, 8);
  state.receipts.unshift({
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    time: timeStr,
    ...entry,
  });
  saveReceipts();
  renderReceipts();
}

function updateReceipt(id, patch) {
  const item = state.receipts.find((r) => r.id === id);
  if (item) {
    Object.assign(item, patch);
    saveReceipts();
    renderReceipts();
  }
}

function renderReceipts() {
  const container = document.getElementById("receiptList");
  if (!state.receipts.length) {
    container.innerHTML = `<div class="receipt-empty">No transactions submitted in this session yet. Connect MetaMask on Base Sepolia and submit a deposit, flow, or owner transaction to capture clickable Basescan receipts here.</div>`;
    return;
  }

  container.innerHTML = state.receipts
    .map((r) => {
      const tone =
        r.status === "CONFIRMED"
          ? "tone-green"
          : r.status === "QUARANTINE_BLOCKED" || r.status === "FAILED"
            ? "tone-red"
            : "tone-ink";
      const links = [];
      if (r.txHash) {
        links.push(
          `<a class="explorer-link" href="${baseExplorerUrl(`/tx/${r.txHash}`)}" target="_blank" rel="noreferrer">Basescan tx ${shortHex(r.txHash)} ↗</a>`
        );
      }
      if (state.brainAddress && window.ethers.isAddress(state.brainAddress)) {
        links.push(
          `<a class="explorer-link" href="${lasnaExplorerUrl(`/address/${state.brainAddress}`)}" target="_blank" rel="noreferrer">Inspect Brain on Reactscan ↗</a>`
        );
      }
      return `
        <div class="receipt-row">
          <div class="receipt-top">
            <span class="receipt-title ${tone}">${escapeHtml(r.status)} · ${escapeHtml(r.action)}</span>
            <span class="receipt-time">${escapeHtml(r.time)}</span>
          </div>
          <div class="receipt-detail">${escapeHtml(r.detail)}</div>
          ${links.length ? `<div class="receipt-links">${links.join("")}</div>` : ""}
        </div>
      `;
    })
    .join("");
}

function setFeedback(elId, message, tone = "tone-muted") {
  const el = document.getElementById(elId);
  if (!el) return;
  el.className = `inline-feedback ${tone}`;
  el.innerHTML = message;
}

function updateExplorerLinks() {
  const vaultLink = document.getElementById("linkVaultExplorer");
  const brainLink = document.getElementById("linkBrainExplorer");

  if (state.vaultAddress && window.ethers.isAddress(state.vaultAddress)) {
    vaultLink.href = baseExplorerUrl(`/address/${state.vaultAddress}`);
    vaultLink.classList.remove("disabled");
  } else {
    vaultLink.href = baseExplorerUrl("");
    vaultLink.classList.add("disabled");
  }

  if (state.brainAddress && window.ethers.isAddress(state.brainAddress)) {
    brainLink.href = lasnaExplorerUrl(`/address/${state.brainAddress}`);
    brainLink.classList.remove("disabled");
  } else {
    brainLink.href = lasnaExplorerUrl("");
    brainLink.classList.add("disabled");
  }
}

function updateNotice() {
  const noticeEl = document.getElementById("noticeText");
  const hasVault = Boolean(state.vaultAddress && window.ethers.isAddress(state.vaultAddress));
  const hasBrain = Boolean(state.brainAddress && window.ethers.isAddress(state.brainAddress));

  if (hasVault && hasBrain) {
    noticeEl.innerHTML = `Connected to live contracts: <strong>Vault ${shortHex(state.vaultAddress)}</strong> (Base Sepolia) and <strong>Brain ${shortHex(state.brainAddress)}</strong> (Reactive Lasna).`;
  } else if (hasVault) {
    noticeEl.innerHTML = `Vault <strong>${shortHex(state.vaultAddress)}</strong> configured on Base Sepolia. Paste your deployed Reactive Lasna Brain address above for live cross-chain telemetry.`;
  } else {
    noticeEl.innerHTML = `No deployed addresses in <code>deployments.json</code> yet. Run <code>PRIVATE_KEY=... npm run deploy:live</code> or paste any deployed Base Sepolia Vault and Lasna Brain addresses above.`;
  }
}

async function ensureBaseSepolia() {
  if (!window.ethereum) {
    throw new Error("MetaMask (window.ethereum) was not detected in this browser.");
  }
  const targetHex = state.config?.networks?.baseSepolia?.chainHex || "0x14a34";
  const targetRpc = state.config?.networks?.baseSepolia?.rpc || "https://sepolia.base.org";
  const targetExplorer = state.config?.networks?.baseSepolia?.explorer || "https://sepolia.basescan.org";

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetHex }],
    });
  } catch (err) {
    if (err && (err.code === 4902 || err.data?.originalError?.code === 4902)) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: targetHex,
            chainName: "Base Sepolia",
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: [targetRpc],
            blockExplorerUrls: [targetExplorer],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

async function connectWallet() {
  const btn = document.getElementById("btnConnectWallet");
  const meta = document.getElementById("walletMeta");

  if (!window.ethereum) {
    meta.textContent = "MetaMask not detected";
    setFeedback("fbDeposit", "Install MetaMask or open this console in a Web3-enabled browser to sign Base Sepolia transactions.", "tone-red");
    return;
  }

  try {
    btn.disabled = true;
    btn.textContent = "Connecting...";
    await ensureBaseSepolia();

    const browserProvider = new window.ethers.BrowserProvider(window.ethereum);
    await browserProvider.send("eth_requestAccounts", []);
    const signer = await browserProvider.getSigner();
    const addr = await signer.getAddress();
    const network = await browserProvider.getNetwork();
    const nativeBal = await browserProvider.getBalance(addr);

    state.browserProvider = browserProvider;
    state.signer = signer;
    state.walletAddress = addr;
    state.walletChainId = Number(network.chainId);

    btn.textContent = shortHex(addr);
    meta.textContent = `${formatEth(nativeBal)} · Base Sepolia`;
    updateOwnerIndicator();
    await refreshOnChainState();
  } catch (err) {
    const msg = err?.shortMessage || err?.message || "Wallet connection cancelled";
    meta.textContent = "Connection failed";
    setFeedback("fbDeposit", escapeHtml(msg), "tone-red");
    btn.textContent = "Connect MetaMask";
  } finally {
    btn.disabled = false;
  }
}

function updateOwnerIndicator() {
  const badge = document.getElementById("ownerBadge");
  if (!state.vaultOwner) {
    badge.textContent = "Owner status unavailable";
    badge.className = "mono tone-muted";
    return;
  }
  if (!state.walletAddress) {
    badge.textContent = `Owner ${shortHex(state.vaultOwner)}`;
    badge.className = "mono tone-muted";
    return;
  }
  if (state.walletAddress.toLowerCase() === state.vaultOwner.toLowerCase()) {
    badge.textContent = "Connected wallet is Vault Owner";
    badge.className = "mono tone-green";
  } else {
    badge.textContent = `Owner is ${shortHex(state.vaultOwner)} (read-only)`;
    badge.className = "mono tone-muted";
  }
}

function getWritableVault() {
  if (!state.signer || !state.walletAddress) {
    throw new Error("Connect MetaMask on Base Sepolia first.");
  }
  if (!state.vaultAddress || !window.ethers.isAddress(state.vaultAddress)) {
    throw new Error("Enter a valid Base Sepolia TitanRouterVault address in the top bar.");
  }
  const abi = state.config?.abis?.TitanRouterVault || [];
  return new window.ethers.Contract(state.vaultAddress, abi, state.signer);
}

function getReadableVault() {
  if (!state.vaultAddress || !window.ethers.isAddress(state.vaultAddress)) return null;
  const abi = state.config?.abis?.TitanRouterVault || [];
  return new window.ethers.Contract(state.vaultAddress, abi, state.baseReadProvider);
}

function getReadableBrain() {
  if (!state.brainAddress || !window.ethers.isAddress(state.brainAddress)) return null;
  const abi = state.config?.abis?.TitanReactiveBrain || [];
  return new window.ethers.Contract(state.brainAddress, abi, state.lasnaReadProvider);
}

function parseVaultRevert(err, vaultContract) {
  const data = err?.data || err?.info?.error?.data || err?.error?.data;
  if (data && vaultContract?.interface) {
    try {
      const parsed = vaultContract.interface.parseError(data);
      if (parsed) {
        if (parsed.name === "SpenderIsQuarantined") {
          const spender = parsed.args[0];
          const score = Number(parsed.args[1]);
          return {
            isQuarantine: true,
            spender,
            score,
            message: `SpenderIsQuarantined(${shortHex(spender)}, score ${score}/1000)`,
          };
        }
        return { isQuarantine: false, message: `Contract reverted: ${parsed.name}()` };
      }
    } catch {
      // fall through to generic message
    }
  }
  const raw = err?.shortMessage || err?.reason || err?.message || "Transaction failed";
  if (raw.includes("SpenderIsQuarantined")) {
    return { isQuarantine: true, message: raw };
  }
  return { isQuarantine: false, message: raw };
}

async function inspectFlowSpender() {
  const input = document.getElementById("inFlowSpender");
  const out = document.getElementById("flowSpenderState");
  const addr = input.value.trim();

  if (!addr) {
    out.textContent = "Enter a valid 0x address";
    out.className = "tone-muted";
    return;
  }
  if (!window.ethers.isAddress(addr)) {
    out.textContent = "Invalid address format";
    out.className = "tone-red";
    return;
  }

  const vault = getReadableVault();
  if (!vault) {
    out.textContent = "Configure Vault address to check on-chain status";
    out.className = "tone-muted";
    return;
  }

  out.textContent = "Checking Base Sepolia state...";
  out.className = "tone-muted";

  try {
    const [verified, quarantined, score] = await Promise.all([
      vault.verifiedSpenders(addr),
      vault.quarantinedSpenders(addr),
      vault.quarantineScore(addr),
    ]);

    if (quarantined) {
      out.textContent = `QUARANTINED (MLP Score ${Number(score)} / 1000)`;
      out.className = "tone-red";
    } else if (verified) {
      out.textContent = "Verified Router (Whitelisted)";
      out.className = "tone-green";
    } else {
      out.textContent = "Unverified Spender (Monitored by Reactive MLP)";
      out.className = "tone-ink";
    }
  } catch (err) {
    out.textContent = "Unable to read spender state from RPC";
    out.className = "tone-muted";
  }
}

async function refreshOnChainState() {
  const syncEl = document.getElementById("lastSyncTime");
  const vault = getReadableVault();
  const brain = getReadableBrain();

  const elBal = document.getElementById("telUserBalance");
  const elReserve = document.getElementById("telCallbackReserve");
  const elDeposits = document.getElementById("telTotalDeposits");
  const elFlows = document.getElementById("telNormalFlows");
  const elBlocked = document.getElementById("telBlockedDrains");
  const elOwner = document.getElementById("telVaultOwner");
  const elEvals = document.getElementById("telBrainEvals");
  const elQuarantines = document.getElementById("telBrainQuarantines");

  if (vault) {
    try {
      const [reserve, totalDep, normalFlows, blockedDrains, ownerAddr, userBal] = await Promise.all([
        vault.callbackReserve(),
        vault.totalUserDeposits(),
        vault.totalNormalFlows(),
        vault.totalBlockedDrains(),
        vault.owner(),
        state.walletAddress ? vault.balances(state.walletAddress) : Promise.resolve(null),
      ]);

      state.vaultOwner = ownerAddr;
      elReserve.textContent = formatEth(reserve);
      elDeposits.textContent = formatEth(totalDep);
      elFlows.textContent = Number(normalFlows).toLocaleString("en-US");
      elBlocked.textContent = Number(blockedDrains).toLocaleString("en-US");
      elOwner.innerHTML = `<a href="${baseExplorerUrl(`/address/${ownerAddr}`)}" target="_blank" rel="noreferrer">${shortHex(ownerAddr)} ↗</a>`;
      elBal.textContent = userBal !== null ? formatEth(userBal) : "Connect wallet";
      updateOwnerIndicator();

      if (state.walletAddress && state.browserProvider) {
        const nativeBal = await state.browserProvider.getBalance(state.walletAddress);
        document.getElementById("walletMeta").textContent = `${formatEth(nativeBal)} · Base Sepolia`;
      }
    } catch {
      elReserve.textContent = "RPC read error";
      elDeposits.textContent = "RPC read error";
      elFlows.textContent = "RPC read error";
      elBlocked.textContent = "RPC read error";
      elOwner.textContent = "RPC read error";
    }
  } else {
    state.vaultOwner = null;
    elBal.textContent = state.walletAddress ? "Configure Vault" : "Connect wallet";
    elReserve.textContent = "Not configured";
    elDeposits.textContent = "Not configured";
    elFlows.textContent = "Not configured";
    elBlocked.textContent = "Not configured";
    elOwner.textContent = "Not configured";
    updateOwnerIndicator();
  }

  if (brain) {
    try {
      const [evals, quarantines] = await Promise.all([
        brain.totalEvaluations(),
        brain.totalQuarantinesDispatched(),
      ]);
      elEvals.textContent = Number(evals).toLocaleString("en-US");
      elQuarantines.textContent = Number(quarantines).toLocaleString("en-US");
    } catch {
      elEvals.textContent = "RPC read error";
      elQuarantines.textContent = "RPC read error";
    }
  } else {
    elEvals.textContent = "Not configured";
    elQuarantines.textContent = "Not configured";
  }

  syncEl.textContent = `Synced ${new Date().toTimeString().slice(0, 8)}`;

  if (document.getElementById("inFlowSpender").value.trim()) {
    inspectFlowSpender();
  }
}

async function handleDeposit() {
  const btn = document.getElementById("btnDeposit");
  const amtStr = document.getElementById("inDepositEth").value.trim();

  if (!amtStr || Number(amtStr) <= 0) {
    setFeedback("fbDeposit", "Enter a positive ETH amount to deposit.", "tone-red");
    return;
  }

  try {
    await ensureBaseSepolia();
    const vault = getWritableVault();
    btn.disabled = true;
    setFeedback("fbDeposit", "Confirm deposit() in MetaMask...", "tone-ink");

    const tx = await vault.deposit({ value: window.ethers.parseEther(amtStr) });
    const receiptId = `${Date.now()}-dep`;
    state.receipts.unshift({
      id: receiptId,
      time: new Date().toTimeString().slice(0, 8),
      action: "deposit()",
      status: "PENDING",
      detail: `Depositing ${amtStr} ETH into TitanRouterVault`,
      txHash: tx.hash,
    });
    saveReceipts();
    renderReceipts();

    setFeedback(
      "fbDeposit",
      `Submitted tx <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">${shortHex(tx.hash)} ↗</a>. Waiting for Base Sepolia confirmation...`,
      "tone-ink"
    );

    const rec = await tx.wait();
    updateReceipt(receiptId, {
      status: "CONFIRMED",
      detail: `Deposited ${amtStr} ETH · block #${rec.blockNumber}`,
    });
    setFeedback(
      "fbDeposit",
      `Confirmed in block #${rec.blockNumber}. <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">View on Basescan ↗</a>`,
      "tone-green"
    );
    await refreshOnChainState();
  } catch (err) {
    const parsed = parseVaultRevert(err, getReadableVault());
    setFeedback("fbDeposit", escapeHtml(parsed.message), "tone-red");
  } finally {
    btn.disabled = false;
  }
}

async function handleExecuteFlow() {
  const btn = document.getElementById("btnExecuteFlow");
  const spender = document.getElementById("inFlowSpender").value.trim();
  const amtStr = document.getElementById("inFlowAmount").value.trim();

  if (!window.ethers.isAddress(spender)) {
    setFeedback("fbExecuteFlow", "Enter a valid 0x spender address.", "tone-red");
    return;
  }
  if (!amtStr || Number(amtStr) <= 0) {
    setFeedback("fbExecuteFlow", "Enter a positive ETH amount.", "tone-red");
    return;
  }

  let vault = null;
  try {
    await ensureBaseSepolia();
    vault = getWritableVault();
    btn.disabled = true;
    setFeedback("fbExecuteFlow", "Confirm executeFlow() in MetaMask...", "tone-ink");

    const tx = await vault.executeFlow(spender, window.ethers.parseEther(amtStr));
    const receiptId = `${Date.now()}-flow`;
    state.receipts.unshift({
      id: receiptId,
      time: new Date().toTimeString().slice(0, 8),
      action: "executeFlow()",
      status: "PENDING",
      detail: `Sending ${amtStr} ETH to ${shortHex(spender)}`,
      txHash: tx.hash,
    });
    saveReceipts();
    renderReceipts();

    setFeedback(
      "fbExecuteFlow",
      `Submitted tx <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">${shortHex(tx.hash)} ↗</a>. Waiting for confirmation...`,
      "tone-ink"
    );

    const rec = await tx.wait();
    updateReceipt(receiptId, {
      status: "CONFIRMED",
      detail: `Flow ${amtStr} ETH -> ${shortHex(spender)} settled in block #${rec.blockNumber} (FlowExecuted emitted)`,
    });
    setFeedback(
      "fbExecuteFlow",
      `Settled in block #${rec.blockNumber}. Reactive Lasna will evaluate FlowExecuted automatically. <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">View on Basescan ↗</a>`,
      "tone-green"
    );
    await refreshOnChainState();
  } catch (err) {
    const parsed = parseVaultRevert(err, vault || getReadableVault());
    if (parsed.isQuarantine) {
      addReceipt({
        action: "executeFlow()",
        status: "QUARANTINE_BLOCKED",
        detail: `Surgical revert prevented ${amtStr} ETH outflow to ${shortHex(spender)}: ${parsed.message}`,
      });
      setFeedback(
        "fbExecuteFlow",
        `Blocked on-chain by Titan surgical quarantine: <code>${escapeHtml(parsed.message)}</code>`,
        "tone-red"
      );
    } else {
      setFeedback("fbExecuteFlow", escapeHtml(parsed.message), "tone-red");
    }
    await inspectFlowSpender();
  } finally {
    btn.disabled = false;
  }
}

async function handleOwnerTx(actionLabel, txBuilder, detailDesc) {
  let vault = null;
  try {
    await ensureBaseSepolia();
    vault = getWritableVault();
    setFeedback("fbOwner", `Confirm ${actionLabel} in MetaMask...`, "tone-ink");

    const tx = await txBuilder(vault);
    const receiptId = `${Date.now()}-own`;
    state.receipts.unshift({
      id: receiptId,
      time: new Date().toTimeString().slice(0, 8),
      action: actionLabel,
      status: "PENDING",
      detail: detailDesc,
      txHash: tx.hash,
    });
    saveReceipts();
    renderReceipts();

    setFeedback(
      "fbOwner",
      `Submitted <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">${shortHex(tx.hash)} ↗</a>. Waiting for Base Sepolia confirmation...`,
      "tone-ink"
    );

    const rec = await tx.wait();
    updateReceipt(receiptId, {
      status: "CONFIRMED",
      detail: `${detailDesc} · block #${rec.blockNumber}`,
    });
    setFeedback(
      "fbOwner",
      `${actionLabel} confirmed in block #${rec.blockNumber}. <a class="explorer-link" href="${baseExplorerUrl(`/tx/${tx.hash}`)}" target="_blank" rel="noreferrer">View on Basescan ↗</a>`,
      "tone-green"
    );
    await refreshOnChainState();
  } catch (err) {
    const parsed = parseVaultRevert(err, vault || getReadableVault());
    setFeedback("fbOwner", escapeHtml(parsed.message), "tone-red");
  }
}

async function updateMlpInspector() {
  const uniqueVictims = Number(document.getElementById("inVictims").value);
  const totalOutflowEth = document.getElementById("inOutflow").value;
  const deltaSeconds = Number(document.getElementById("inDt").value);
  const isVerifiedSpender = document.getElementById("inVerified").checked;

  document.getElementById("valVictims").textContent = String(uniqueVictims);
  document.getElementById("valOutflow").textContent = `${Number(totalOutflowEth).toFixed(1)} ETH`;
  document.getElementById("valDt").textContent = `${deltaSeconds} s`;

  const payload = {
    uniqueVictims,
    totalOutflowEth,
    isVerifiedSpender,
    deltaSeconds,
    brainAddress:
      state.brainAddress && window.ethers.isAddress(state.brainAddress) ? state.brainAddress : undefined,
  };

  try {
    const res = await fetch("/api/live-mlp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    document.getElementById("mlpResultScore").textContent = `${data.riskScore} / 1000`;

    const verdictEl = document.getElementById("mlpVerdict");
    verdictEl.textContent = data.wouldQuarantine ? "QUARANTINE SPENDER" : "CLEAR FLOW";
    verdictEl.className = `verdict-label ${data.wouldQuarantine ? "tone-red" : "tone-green"}`;

    const sourceEl = document.getElementById("mlpSource");
    if (data.source === "live-lasna-contract") {
      sourceEl.textContent = `Source: Live Reactive Lasna contract inspectScore() (${shortHex(data.brainAddress)})`;
    } else {
      sourceEl.textContent = "Source: Exact Solidity fixed-point mirror (paste deployed Lasna Brain address to query RPC live)";
    }

    const hidden = Array.isArray(data.hiddenNeurons) ? data.hiddenNeurons : [0, 0, 0, 0, 0, 0];
    const maxAct = Math.max(500, ...hidden);

    document.getElementById("neuronList").innerHTML = hidden
      .map((val, idx) => {
        const pct = Math.min(100, Math.round((val / maxAct) * 100));
        const meta = NEURON_META[idx] || { label: `h${idx}`, damper: false };
        return `
          <div class="neuron-row">
            <span>${meta.label}</span>
            <div class="bar-track">
              <div class="bar-fill ${meta.damper ? "negative-damper" : ""}" style="width:${pct}%"></div>
            </div>
            <span class="mono" style="text-align:right">${val}</span>
          </div>
        `;
      })
      .join("");
  } catch (err) {
    document.getElementById("mlpSource").textContent = `MLP query error: ${err.message}`;
  }
}

async function probeRpcStatus() {
  const ledger = document.getElementById("rpcStatusLedger");
  const dotBase = document.getElementById("dotBase");
  const dotLasna = document.getElementById("dotLasna");
  const hdrBase = document.getElementById("hdrBaseText");
  const hdrLasna = document.getElementById("hdrLasnaText");

  try {
    const res = await fetch("/api/rpc-status");
    const data = await res.json();

    const baseOk = Boolean(data.baseSepolia?.ok);
    const lasnaOk = Boolean(data.reactiveLasna?.ok);

    dotBase.className = `status-dot ${baseOk ? "online" : "error"}`;
    dotLasna.className = `status-dot ${lasnaOk ? "online" : "error"}`;

    const baseBlock = baseOk && data.baseSepolia.result ? parseInt(data.baseSepolia.result, 16) : null;
    const lasnaChain = lasnaOk && data.reactiveLasna.result ? parseInt(data.reactiveLasna.result, 16) : null;

    hdrBase.textContent = baseBlock
      ? `Base Sepolia · #${baseBlock.toLocaleString("en-US")}`
      : "Base Sepolia · 84532";
    hdrLasna.textContent = lasnaChain
      ? `Reactive Lasna · ${lasnaChain} (${data.reactiveLasna.latencyMs}ms)`
      : "Reactive Lasna · 5318007";

    ledger.innerHTML = `
      <div class="kv-row">
        <span class="kv-key">Base Sepolia (sepolia.base.org)</span>
        <span class="kv-val ${baseOk ? "tone-green" : "tone-red"}">
          ${baseOk ? `HTTP ${data.baseSepolia.httpStatus} · Block #${baseBlock ? baseBlock.toLocaleString("en-US") : data.baseSepolia.result} · ${data.baseSepolia.latencyMs} ms` : escapeHtml(data.baseSepolia?.error || "Unreachable")}
        </span>
      </div>
      <div class="kv-row">
        <span class="kv-key">Reactive Lasna (lasna-rpc.rnk.dev)</span>
        <span class="kv-val ${lasnaOk ? "tone-green" : "tone-red"}">
          ${lasnaOk ? `HTTP ${data.reactiveLasna.httpStatus} · Chain ${lasnaChain || data.reactiveLasna.result} · ${data.reactiveLasna.latencyMs} ms` : escapeHtml(data.reactiveLasna?.error || "Unreachable")}
        </span>
      </div>
    `;
  } catch (err) {
    ledger.innerHTML = `<div class="kv-row"><span class="kv-key">RPC Probe</span><span class="kv-val tone-red">${escapeHtml(err.message)}</span></div>`;
  }
}

function renderOmniRegistry() {
  const ledger = document.getElementById("omniAddressLedger");
  const omni = state.config?.omniAddresses || {};
  const rows = [
    {
      label: "Reactive Lasna System Contract (5318007)",
      addr: omni.lasnaSystemContract || "0x8888888888888888888888888888888888888888",
      href: lasnaExplorerUrl(`/address/${omni.lasnaSystemContract || "0x8888888888888888888888888888888888888888"}`),
    },
    {
      label: "Base Sepolia Callback Proxy (84532)",
      addr: omni.baseSepoliaCallbackProxy || "0x476F44b11F5C942c58f4c8E3d0300E5710743585",
      href: baseExplorerUrl(`/address/${omni.baseSepoliaCallbackProxy || "0x476F44b11F5C942c58f4c8E3d0300E5710743585"}`),
    },
    {
      label: "Unichain Sepolia Callback Proxy (1301)",
      addr: omni.unichainSepoliaCallbackProxy || "0x775c9B990ADe401060B78D0e98684eEf8d2466C1",
      href: null,
    },
    {
      label: "Base Sepolia lREACT Faucet (84532)",
      addr: omni.baseSepoliaReactFaucet || "0x2afaFD298b23b62760711756088F75B7409f5967",
      href: baseExplorerUrl(`/address/${omni.baseSepoliaReactFaucet || "0x2afaFD298b23b62760711756088F75B7409f5967"}`),
    },
  ];

  if (state.vaultAddress && window.ethers.isAddress(state.vaultAddress)) {
    rows.push({
      label: "Configured TitanRouterVault (Base Sepolia)",
      addr: state.vaultAddress,
      href: baseExplorerUrl(`/address/${state.vaultAddress}`),
    });
  }
  if (state.brainAddress && window.ethers.isAddress(state.brainAddress)) {
    rows.push({
      label: "Configured TitanReactiveBrain (Lasna)",
      addr: state.brainAddress,
      href: lasnaExplorerUrl(`/address/${state.brainAddress}`),
    });
  }

  ledger.innerHTML = rows
    .map((row) => {
      const valHtml = row.href
        ? `<a href="${row.href}" target="_blank" rel="noreferrer">${escapeHtml(row.addr)} ↗</a>`
        : escapeHtml(row.addr);
      return `
        <div class="kv-row">
          <span class="kv-key">${escapeHtml(row.label)}</span>
          <span class="kv-val">${valHtml}</span>
        </div>
      `;
    })
    .join("");
}

function activateTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.hidden = p.id !== `panel-${tabName}`;
  });
  if (tabName === "status") {
    probeRpcStatus();
    renderOmniRegistry();
  }
  if (tabName === "mlp") {
    updateMlpInspector();
  }
}

function applyConfiguredAddresses() {
  const vaultVal = document.getElementById("inputVaultAddress").value.trim();
  const brainVal = document.getElementById("inputBrainAddress").value.trim();
  state.vaultAddress = vaultVal;
  state.brainAddress = brainVal;

  try {
    if (vaultVal) localStorage.setItem(STORAGE_KEYS.vault, vaultVal);
    else localStorage.removeItem(STORAGE_KEYS.vault);
    if (brainVal) localStorage.setItem(STORAGE_KEYS.brain, brainVal);
    else localStorage.removeItem(STORAGE_KEYS.brain);
  } catch {
    // ignore storage errors
  }

  updateExplorerLinks();
  updateNotice();
  renderOmniRegistry();
  refreshOnChainState();
  updateMlpInspector();
}

function bindEvents() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });

  document.getElementById("btnConnectWallet").addEventListener("click", connectWallet);
  document.getElementById("btnSyncContracts").addEventListener("click", applyConfiguredAddresses);
  document.getElementById("btnRefreshState").addEventListener("click", refreshOnChainState);
  document.getElementById("btnClearReceipts").addEventListener("click", () => {
    state.receipts = [];
    saveReceipts();
    renderReceipts();
  });

  document.getElementById("inputVaultAddress").addEventListener("change", applyConfiguredAddresses);
  document.getElementById("inputBrainAddress").addEventListener("change", applyConfiguredAddresses);

  document.getElementById("btnDeposit").addEventListener("click", handleDeposit);
  document.getElementById("btnExecuteFlow").addEventListener("click", handleExecuteFlow);
  document.getElementById("inFlowSpender").addEventListener("input", inspectFlowSpender);

  document.getElementById("btnVerifySpender").addEventListener("click", () => {
    const spender = document.getElementById("inWhitelistSpender").value.trim();
    if (!window.ethers.isAddress(spender)) {
      setFeedback("fbOwner", "Enter a valid spender address to whitelist.", "tone-red");
      return;
    }
    handleOwnerTx("setVerifiedSpender(true)", (v) => v.setVerifiedSpender(spender, true), `Whitelisted ${shortHex(spender)}`);
  });

  document.getElementById("btnRevokeSpender").addEventListener("click", () => {
    const spender = document.getElementById("inWhitelistSpender").value.trim();
    if (!window.ethers.isAddress(spender)) {
      setFeedback("fbOwner", "Enter a valid spender address to revoke.", "tone-red");
      return;
    }
    handleOwnerTx("setVerifiedSpender(false)", (v) => v.setVerifiedSpender(spender, false), `Revoked verified flag on ${shortHex(spender)}`);
  });

  document.getElementById("btnFundReserve").addEventListener("click", () => {
    const amtStr = document.getElementById("inReserveEth").value.trim();
    if (!amtStr || Number(amtStr) <= 0) {
      setFeedback("fbOwner", "Enter a positive ETH amount to fund callbackReserve.", "tone-red");
      return;
    }
    handleOwnerTx(
      "fundCallbackReserve()",
      (v) => v.fundCallbackReserve({ value: window.ethers.parseEther(amtStr) }),
      `Funded segregated callbackReserve with ${amtStr} ETH`
    );
  });

  document.getElementById("btnReleaseQuarantine").addEventListener("click", () => {
    const spender = document.getElementById("inReleaseSpender").value.trim();
    if (!window.ethers.isAddress(spender)) {
      setFeedback("fbOwner", "Enter a valid quarantined spender address to release.", "tone-red");
      return;
    }
    handleOwnerTx("releaseQuarantine()", (v) => v.releaseQuarantine(spender), `Released quarantine for ${shortHex(spender)}`);
  });

  ["inVictims", "inOutflow", "inDt", "inVerified"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      clearTimeout(state.mlpDebounce);
      state.mlpDebounce = setTimeout(updateMlpInspector, 80);
    });
  });

  document.getElementById("btnProbeRpc").addEventListener("click", probeRpcStatus);

  if (window.ethereum && typeof window.ethereum.on === "function") {
    window.ethereum.on("accountsChanged", async (accounts) => {
      if (!accounts || accounts.length === 0) {
        state.walletAddress = null;
        state.signer = null;
        document.getElementById("btnConnectWallet").textContent = "Connect MetaMask";
        document.getElementById("walletMeta").textContent = "Not connected";
        updateOwnerIndicator();
        refreshOnChainState();
      } else {
        await connectWallet();
      }
    });
    window.ethereum.on("chainChanged", () => {
      refreshOnChainState();
    });
  }
}

async function init() {
  loadSavedReceipts();
  renderReceipts();
  bindEvents();

  try {
    const res = await fetch("/api/config");
    state.config = await res.json();

    const baseRpc = state.config?.networks?.baseSepolia?.rpc || "https://sepolia.base.org";
    const lasnaRpc = state.config?.networks?.reactiveLasna?.rpc || "https://lasna-rpc.rnk.dev/";
    state.baseReadProvider = new window.ethers.JsonRpcProvider(baseRpc);
    state.lasnaReadProvider = new window.ethers.JsonRpcProvider(lasnaRpc);

    const depVault = state.config?.deployments?.baseSepolia?.titanRouterVault || "";
    const depBrain = state.config?.deployments?.reactiveLasna?.titanReactiveBrain || "";
    const savedVault = localStorage.getItem(STORAGE_KEYS.vault) || "";
    const savedBrain = localStorage.getItem(STORAGE_KEYS.brain) || "";

    state.vaultAddress = depVault || savedVault;
    state.brainAddress = depBrain || savedBrain;

    document.getElementById("inputVaultAddress").value = state.vaultAddress;
    document.getElementById("inputBrainAddress").value = state.brainAddress;

    updateExplorerLinks();
    updateNotice();
    renderOmniRegistry();

    await Promise.all([probeRpcStatus(), refreshOnChainState(), updateMlpInspector()]);

    state.pollTimer = setInterval(() => {
      if (!document.hidden) {
        refreshOnChainState();
      }
    }, 12000);
  } catch (err) {
    document.getElementById("noticeText").textContent = `Failed to load /api/config: ${err.message}`;
  }
}

document.addEventListener("DOMContentLoaded", init);
