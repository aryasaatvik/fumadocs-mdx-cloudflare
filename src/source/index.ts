import { source as createSource } from "fumadocs-core/source";
import type { Source, PageData } from "fumadocs-core/source";
import { parseFrontmatter } from "@fumadocs/mdx-remote";

export interface R2SourceOptions<TFrontmatter extends PageData> {
  /** R2 bucket binding containing MDX content. */
  bucket: R2Bucket;

  /** Key prefix to filter objects (e.g. "blog/"). */
  prefix: string;

  /**
   * Validate and transform raw frontmatter data.
   * Can be a Zod schema (with `.parse()`) or a plain function.
   */
  schema:
    | { parse: (data: unknown) => TFrontmatter }
    | ((data: unknown) => TFrontmatter);

  /** Derive slugs from an R2 object key. Returns slug segments. */
  slug: (key: string) => string | string[];
}

/**
 * Create a fumadocs Source from R2 bucket content.
 * Lists objects with the given prefix, extracts frontmatter, validates with schema,
 * and returns a Source suitable for fumadocs loader().
 */
export async function createR2Source<TFrontmatter extends PageData>(
  options: R2SourceOptions<TFrontmatter>,
): Promise<Source<{ pageData: TFrontmatter; metaData: never }>> {
  const { bucket, prefix, schema, slug: slugFn } = options;

  const parse = typeof schema === "function" ? schema : (d: unknown) => schema.parse(d);

  const listed = await bucket.list({ prefix });
  const pages = await Promise.all(
    listed.objects.map(async (obj) => {
      const object = await bucket.get(obj.key);
      if (!object) return null;

      const source = await object.text();
      const { frontmatter: data } = parseFrontmatter(source);

      let frontmatter: TFrontmatter;
      try {
        frontmatter = parse(data);
      } catch {
        return null;
      }

      const rawSlug = slugFn(obj.key);
      const slugs = Array.isArray(rawSlug) ? rawSlug : [rawSlug];

      return {
        type: "page" as const,
        path: obj.key,
        slugs,
        data: frontmatter,
      };
    }),
  );

  return createSource({
    pages: pages.filter((p): p is NonNullable<typeof p> => p !== null),
    metas: [],
  });
}
