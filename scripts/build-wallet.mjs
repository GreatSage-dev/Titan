import { build } from "esbuild";

await build({
  entryPoints: ["src/walletBridge.jsx"],
  bundle: true,
  format: "iife",
  minify: true,
  target: ["es2020"],
  define: {
    "process.env.NODE_ENV": '"production"',
    global: "globalThis",
  },
  outfile: "public/vendor/wallet-bridge.js",
});

console.log("Built public/vendor/wallet-bridge.js and public/vendor/wallet-bridge.css");
