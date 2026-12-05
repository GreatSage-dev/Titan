import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@rainbow-me/rainbowkit/styles.css";
import {
  RainbowKitProvider,
  ConnectButton,
  connectorsForWallets,
  useConnectModal,
  lightTheme,
} from "@rainbow-me/rainbowkit";
import {
  injectedWallet,
  metaMaskWallet,
  coinbaseWallet,
  rabbyWallet,
  okxWallet,
  rainbowWallet,
} from "@rainbow-me/rainbowkit/wallets";
import {
  WagmiProvider,
  createConfig,
  http,
  useAccount,
  useWalletClient,
  useSwitchChain,
} from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { defineChain } from "viem";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const reactiveLasna = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://lasna-rpc.rnk.dev/"] },
  },
  blockExplorers: {
    default: { name: "Reactscan", url: "https://lasna.reactscan.net" },
  },
  testnet: true,
});

const projectId = window.TITAN_WC_PROJECT_ID || "titan-reactive-omni-local";

const connectors = connectorsForWallets(
  [
    {
      groupName: "Recommended",
      wallets: [injectedWallet, metaMaskWallet, coinbaseWallet, rabbyWallet, okxWallet, rainbowWallet],
    },
  ],
  {
    appName: "Titan Live Console",
    projectId,
  }
);

const wagmiConfig = createConfig({
  connectors,
  chains: [baseSepolia, reactiveLasna],
  transports: {
    [baseSepolia.id]: http("https://sepolia.base.org"),
    [reactiveLasna.id]: http("https://lasna-rpc.rnk.dev/"),
  },
  ssr: false,
});

const queryClient = new QueryClient();

function WalletSyncBridge() {
  const { address, chainId, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { openConnectModal } = useConnectModal();
  const { switchChainAsync } = useSwitchChain();

  useEffect(() => {
    let cancelled = false;

    const switchToBaseSepolia = async () => {
      if (!switchChainAsync) return;
      await switchChainAsync({ chainId: baseSepolia.id });
    };

    window.__titanWalletBridge = {
      openConnectModal,
      switchToBaseSepolia,
    };

    async function sync() {
      let browserProvider = null;
      let signer = null;

      if (isConnected && address && walletClient && window.ethers) {
        try {
          browserProvider = new window.ethers.BrowserProvider(walletClient.transport, "any");
          signer = await browserProvider.getSigner(address);
        } catch {
          browserProvider = null;
          signer = null;
        }
      }

      if (cancelled) return;

      const payload = {
        isConnected: Boolean(isConnected && address),
        address: address || null,
        chainId: chainId || null,
        browserProvider,
        signer,
        openConnectModal,
        switchToBaseSepolia,
      };

      window.__titanLatestWalletState = payload;
      if (typeof window.onTitanWalletChanged === "function") {
        window.onTitanWalletChanged(payload);
      }
    }

    sync();
    return () => {
      cancelled = true;
    };
  }, [address, chainId, isConnected, walletClient, openConnectModal, switchChainAsync]);

  return (
    <ConnectButton
      chainStatus={{ smallScreen: "icon", largeScreen: "full" }}
      accountStatus={{ smallScreen: "avatar", largeScreen: "full" }}
      showBalance={{ smallScreen: false, largeScreen: true }}
    />
  );
}

function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          modalSize="compact"
          theme={lightTheme({
            accentColor: "#0f172a",
            accentColorForeground: "#ffffff",
            borderRadius: "large",
            fontStack: "system",
          })}
        >
          <WalletSyncBridge />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function mountWalletBridge() {
  const el = document.getElementById("rainbowkitMount");
  if (!el) return;
  createRoot(el).render(<App />);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountWalletBridge);
} else {
  mountWalletBridge();
}
