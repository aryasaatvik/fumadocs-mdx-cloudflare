import type {
  CacheOptions,
  CachedRenderer,
  Renderer,
  RenderResult,
} from "./types";

/**
 * Wraps a base renderer with KV read-through caching.
 *
 * - `render(key, source)` checks KV first, renders on miss, stores result.
 * - `invalidate(key)` removes cached HTML + TOC.
 */
export function withCache(
  renderer: Renderer,
  options: CacheOptions,
): CachedRenderer {
  const { kv, prefix } = options;

  function htmlKey(key: string): string {
    return `${prefix}:html:${key}`;
  }

  function tocKey(key: string): string {
    return `${prefix}:toc:${key}`;
  }

  return {
    async render(key: string, source: string): Promise<RenderResult> {
      // Fast path: check KV cache
      const [cachedHtml, cachedToc] = await Promise.all([
        kv.get(htmlKey(key), "text"),
        kv.get(tocKey(key), "text"),
      ]);

      if (cachedHtml !== null) {
        return {
          html: cachedHtml,
          toc: cachedToc ? JSON.parse(cachedToc) : [],
        };
      }

      // Cache miss: render and store
      const result = await renderer.render(source);

      await Promise.all([
        kv.put(htmlKey(key), result.html),
        kv.put(tocKey(key), JSON.stringify(result.toc)),
      ]);

      return result;
    },

    async invalidate(key: string): Promise<void> {
      await Promise.all([
        kv.delete(htmlKey(key)),
        kv.delete(tocKey(key)),
      ]);
    },
  };
}
