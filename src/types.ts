import type { CompilerOptions } from "@fumadocs/mdx-remote";
import type { CreateWorkerOptions } from "@cloudflare/worker-bundler";

export interface TocItem {
  title: string;
  url: string;
  depth: number;
}

export interface RenderResult {
  html: string;
  toc: TocItem[];
}

export interface RendererOptions {
  /** The WorkerLoader binding from wrangler config. */
  workerLoader: WorkerLoader;

  /** Options passed to `@fumadocs/mdx-remote` createCompiler. */
  compilerOptions?: CompilerOptions;

  /** Pinned React version for the worker bundle. */
  react?: { version: string };

  /** Prefix for worker loader IDs (e.g. "blog"). */
  namespace?: string;

  /** Worker compatibility settings for the dynamic worker. */
  worker?: {
    compatibilityDate?: string;
    compatibilityFlags?: string[];
    globalOutbound?: Fetcher | null;
  };

  /** Options forwarded to `@cloudflare/worker-bundler` createWorker. */
  bundler?: Pick<CreateWorkerOptions, "minify" | "sourcemap" | "registry">;
}

export interface Renderer {
  render(source: string): Promise<RenderResult>;
}

export interface CacheOptions {
  /** KV namespace for caching rendered output. */
  kv: KVNamespace;

  /** Key prefix for cache entries (e.g. "blog"). */
  prefix: string;
}

export interface CachedRenderer {
  /** Render with read-through caching. Checks KV first, renders on miss. */
  render(key: string, source: string): Promise<RenderResult>;

  /** Invalidate a cached entry. */
  invalidate(key: string): Promise<void>;
}
