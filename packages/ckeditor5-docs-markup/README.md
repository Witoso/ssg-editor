# @witoso/ckeditor5-docs-markup

CKEditor 5 plugins for the CKEditor 5 documentation markdown dialect (the
markup processed by Umberto):

- `{@link target [label]}` — inline links to guides or API references, edited
  like native links with full round-trip.
- `{@snippet path}` — live-demo embeds, shown as a block card.
- `{@img path [width] alt}` — images, rendered in the editor and serialized
  back to the directive.
- `<info-box [type]>…</info-box>` — editable block containers.
- Unknown custom tags and `{@…}` directives are preserved verbatim and shown
  as read-only raw blocks/chips.

All features are separate opt-in plugins on top of a shared `DocsMarkdown`
base plugin that extends the `Markdown` (GFM) data processor.

## Development

- `pnpm test` — Vitest browser tests (Chromium via Playwright).
- `pnpm build` — types + npm + browser builds into `dist/`.
- `pnpm start` — Vite dev sample (`sample/`), inspect via `window.editor`.
