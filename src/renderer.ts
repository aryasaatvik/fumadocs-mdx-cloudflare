import { createWorker } from "@cloudflare/worker-bundler";

import { createCompiler } from "@fumadocs/mdx-remote";
import { buildRendererModule } from "./module-builder";
import type { Renderer, RendererOptions, RenderResult } from "./types";

const DEFAULT_REACT_VERSION = "19.2.4";
const DEFAULT_COMPAT_DATE = "2026-01-01";

export function createRenderer(options: RendererOptions): Renderer {
  const {
    workerLoader,
    compilerOptions,
    react,
    namespace,
    worker,
    bundler,
  } = options;

  const compiler = createCompiler(compilerOptions);
  const reactVersion = react?.version ?? DEFAULT_REACT_VERSION;

  return {
    async render(source: string): Promise<RenderResult> {
      // 1. Compile MDX — pure AST, no eval.
      const compiled = await compiler.compile({ source, skipRender: true });
      const compiledBody = compiled.compiled;

      // 2. Wrap the function-body output into an ES module source.
      const rendererSource = buildRendererModule(compiledBody);

      // 3. Bundle the renderer + React via worker-bundler (fetches from npm).
      const { mainModule, modules } = await createWorker({
        files: {
          "package.json": JSON.stringify({
            name: "mdx-renderer",
            version: "1.0.0",
            dependencies: {
              react: reactVersion,
              "react-dom": reactVersion,
            },
          }),
          "src/index.js": rendererSource,
        },
        entryPoint: "src/index.js",
        bundle: true,
        ...bundler,
      });

      // 4. Content-hash the compiled body for the Worker Loader id.
      const hash = await hashString(compiledBody);
      const name = namespace ? `${namespace}:${hash}` : hash;

      // 5. Load as a Dynamic Worker and invoke its fetch entrypoint.
      const stub = workerLoader.get(name, async () => ({
        mainModule,
        modules: modules as Record<string, string>,
        compatibilityDate: worker?.compatibilityDate ?? DEFAULT_COMPAT_DATE,
        compatibilityFlags: worker?.compatibilityFlags ?? ["nodejs_compat"],
        globalOutbound: worker?.globalOutbound ?? null,
      }));

      const response = await stub.getEntrypoint().fetch(
        new Request("http://renderer/"),
      );
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Dynamic worker render failed: ${response.status} ${errorText}`,
        );
      }

      return (await response.json()) as RenderResult;
    },
  };
}

async function hashString(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
