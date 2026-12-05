async function loadLiveNetworkStrip() {
  const baseEl = document.getElementById("liveBaseStatus");
  const lasnaEl = document.getElementById("liveLasnaStatus");
  const unichainEl = document.getElementById("liveUnichainStatus");

  try {
    const res = await fetch("/api/rpc-status");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.baseSepolia && data.baseSepolia.ok && data.baseSepolia.result) {
      const blockNum = parseInt(data.baseSepolia.result, 16);
      const formatted = Number.isFinite(blockNum) ? blockNum.toLocaleString("en-US") : data.baseSepolia.result;
      baseEl.textContent = `Block #${formatted} · ${data.baseSepolia.latencyMs} ms`;
      baseEl.className = "network-live tone-green";
    } else {
      baseEl.textContent = "RPC unreachable";
      baseEl.className = "network-live tone-red";
    }

    if (data.reactiveLasna && data.reactiveLasna.ok && data.reactiveLasna.result) {
      const chainNum = parseInt(data.reactiveLasna.result, 16);
      const label = Number.isFinite(chainNum) ? `Chain ${chainNum} Online` : `Online (${data.reactiveLasna.result})`;
      lasnaEl.textContent = `${label} · ${data.reactiveLasna.latencyMs} ms`;
      lasnaEl.className = "network-live tone-green";
    } else {
      lasnaEl.textContent = "RPC unreachable";
      lasnaEl.className = "network-live tone-red";
    }

    if (unichainEl) {
      unichainEl.textContent = "Destination Callback Target · Chain 1301";
      unichainEl.className = "network-live tone-green";
    }
  } catch (err) {
    if (baseEl) {
      baseEl.textContent = "Live RPC probe unavailable";
      baseEl.className = "network-live tone-muted";
    }
    if (lasnaEl) {
      lasnaEl.textContent = "Live RPC probe unavailable";
      lasnaEl.className = "network-live tone-muted";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadLiveNetworkStrip();
});
