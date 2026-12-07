# ckeditor5-docs-markup — working notes

CKEditor 5 plugins for the CKEditor 5 docs markdown dialect ({@link},
{@snippet}, {@img}, <info-box>, raw-block preservation). Package name:
`@witoso/ckeditor5-docs-markup`. Design spec:
`docs/superpowers/specs/2026-07-12-ckeditor5-docs-mode-design.md` (repo root,
untracked).

## Commands (run from this package dir)

- Tests: `pnpm test` (Vitest, **real Chromium via Playwright**, `watch:false`).
  - Single file/test: `pnpm exec vitest run tests/docslink.ts -t "name"`.
  - Globals are on (`describe`/`it`/`expect`); tests live in `tests/**/*.[jt]s`.
- Build: `pnpm run build` (types + npm + browser). **The app imports the built
  `dist/`** — rebuild after export changes. `dist/` is gitignored.
- Sample: `pnpm start` (Vite, serves `sample/`). Inspect via `window.editor`.

## Architecture

- `DocsMarkdown` (base, `requires: ["Markdown"]`): directive registry;
  `afterInit()` wraps `editor.data.processor` with
  `DocsMarkdownDataProcessor` (same pattern as
  `@witoso/ckeditor5-frontmatter`'s `FrontmatterDataProcessor`).
- toView: fence/inline-code-aware string pre-pass rewrites directives to HTML
  placeholders (`<a data-docs-link>`, `<docs-snippet>`, figure/img,
  `<info-box data-type>` with blank-line-separated tags, `<docs-raw>`);
  remark + rehypeDomRaw stitch them into real elements.
- toData: view reducers replace docs constructs with opaque alphanumeric
  tokens; after the inner processor stringifies, tokens are expanded back to
  directive text. **Never inject literal directive text into the view for
  toData** — remark-stringify escapes `<`, `~`, `_`, `` ` ``, `*`, `[`
  (pinned in `tests/assumptions.ts`).
- Feature plugins (`DocsLink`, `DocsSnippet`, `DocsImage`, `DocsInfoBox`,
  `DocsRawBlock`) register scanner handlers + view reducers with
  `DocsMarkdown` in `init()`; the processor wrap happens in `afterInit`.

## Gotchas

- Raw HTML preservation (`preserveHtml`, enabled by `DocsRawBlock`) runs in
  the scanner: an HTML block runs to its matching closing tag (same-name
  nesting, fences skipped), or to the next blank line if it never closes.
  Inline HTML is swapped for placeholders before directive scanning, so
  `{@…}` inside tag attributes is never rewritten.
- Indented lines under a list item are list content, not indented code: the
  scanner tracks `inList` and dedents nested containers, HTML blocks and
  fences. `TokenMap.expand` re-indents multi-line replacements to the list
  item's content column.
- remark-stringify encodes a letter that would join a preceding emphasis run
  (`**a**D…` → `**a**&#x44;…`); `TokenMap.expand` undoes that for tokens.
- Real-docs regression check: `DOCS_CORPUS=… pnpm test:docs-corpus` from the
  repo root (see the root README).
- `tests/assumptions.ts` pins markdown-gfm behavior (verified on 48 and 49). If a ckeditor5 bump
  breaks it, re-verify the whole round-trip design before touching features.
- The Bash tool's cwd resets between calls — always `cd <package>` in the same
  command, or you'll run the root Vitest config (app projects) by mistake.
