/**
 * Builds an ES module source string that wraps a fumadocs-compiled MDX
 * function body and exports a Worker fetch handler which returns rendered HTML.
 *
 * The fumadocs compile output (with `outputFormat: 'function-body'`) looks like:
 *   "use strict";
 *   const {Fragment: _Fragment, jsxDEV: _jsxDEV} = arguments[0];
 *   function _createMdxContent(props) { ... }
 *   function MDXContent(props = {}) { ... }
 *   return { default: MDXContent, toc };
 *
 * We paste this as a literal into the body of a non-arrow function. Inside
 * that function, `arguments` is the real implicit arguments object, so the
 * compiled body's `arguments[0]` reference resolves to whatever we pass as
 * the first positional argument — which is the React JSX runtime.
 *
 * This entire string becomes the source of a virtual "src/index.js" module
 * that workerd parses at module instantiation time. No `new Function()` or
 * `eval` is used at runtime — the compiled body is part of the module source
 * at parse time, which is how workerd's native module loader operates.
 */
export function buildRendererModule(compiled: string): string {
  return `
import * as jsxRuntime from "react/jsx-runtime";
import { renderToString } from "react-dom/server.browser";

function evaluateCompiled(_jsxRuntime) {
${compiled}
}

const { default: Content, toc } = evaluateCompiled(jsxRuntime);

// TOC titles from fumadocs are ReactNodes (e.g., for "Use **code** here"
// style headings). Flatten to plain strings for JSON serialization.
function flattenTitle(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenTitle).join("");
  if (typeof node === "object" && node.props) return flattenTitle(node.props.children);
  return "";
}

const serializedToc = (toc ?? []).map((item) => ({
  title: flattenTitle(item.title),
  url: item.url,
  depth: item.depth,
}));

export default {
  async fetch() {
    const element = Content({});
    const html = renderToString(element);
    return new Response(JSON.stringify({ html, toc: serializedToc }), {
      headers: { "content-type": "application/json" },
    });
  },
};
`;
}
