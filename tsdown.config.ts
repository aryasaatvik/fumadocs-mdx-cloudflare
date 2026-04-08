import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "source/index": "src/source/index.ts",
  },
  format: "esm",
  outputOptions: {
    entryFileNames: "[name].js",
  },
  dts: false,
  clean: true,
  deps: {
    neverBundle: [
      "@fumadocs/mdx-remote",
      "@cloudflare/worker-bundler",
      "fumadocs-core",
      "fumadocs-core/source",
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react-dom/server.browser",
    ],
  },
});
