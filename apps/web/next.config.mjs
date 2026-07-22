import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpack = require("next/dist/compiled/webpack/webpack-lib.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const empty = path.join(__dirname, "lib/shims/empty.js");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@slate/api", "@slate/shared", "@rainbow-me/rainbowkit"],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const api = process.env.API_URL ?? "http://127.0.0.1:4000";
    return [
      { source: "/trpc/:path*", destination: `${api}/trpc/:path*` },
      { source: "/sse/:path*", destination: `${api}/sse/:path*` },
      { source: "/api-health", destination: `${api}/health` },
    ];
  },
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      "@react-native-async-storage/async-storage": false,
      "pino-pretty": false,
    };
    // Coinbase CDP / Base Account optional x402 peers — stub all @x402/* imports.
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@x402(\/.*)?$/, empty));
    config.externals.push("pino-pretty", "lokijs", "encoding");
    return config;
  },
};

export default nextConfig;
