# @witoso/ckeditor5-docs-markup

CKEditor 5 plugins for the CKEditor 5 documentation markdown dialect (the
markup processed by Umberto):

- `{@link target [label]}` — inline links to guides or API references, edited
  through CKEditor's native link UI with full round-trip.
- `{@snippet path}` — live-demo embeds, shown as a block card.
- `{@img path [width] alt}` — images, rendered in the editor and serialized
  back to the directive.
- `<info-box [type]>…</info-box>` — editable block containers.
- Configured custom tags (`code-switcher`, `snippet-footer`, and current
  `ck:*` documentation components by default) and unknown `{@…}` directives
  are preserved verbatim and shown as selectable block/inline widgets.
- Raw HTML the Markdown processor has no model for is preserved the same way:
  HTML blocks and comments, any custom element (`ck:tabs`, `ck:code-block`),
  and inline tags such as `<kbd>` or `<abbr>`. Bare `<strong>`, `<em>`,
  `<code>` and similar stay editable as Markdown formatting.

All features are separate opt-in plugins on top of a shared `DocsMarkdown`
base plugin that extends the `Markdown` (GFM) data processor.

`DocsLink` uses the native `Link` model, commands, and toolbar. Bare guide
paths and `module:` API targets serialize as `{@link ...}`; URL schemes,
fragments, and explicitly relative paths (`/`, `./`, and `../`) remain regular
Markdown links. Keep `link.defaultProtocol` disabled when editing docs so a
guide target such as `features/link` is not rewritten as an HTTPS URL.

`DocsRawBlock` registers `docsRawInline` and `docsRawBlock` toolbar buttons.
Selecting either widget exposes its source form; selected widgets use
CKEditor's standard widget highlight and block widgets retain the native
insert-before/after controls.

Configure image rendering and preserve-only block names under
`docsMarkdown`:

```ts
{
  docsMarkdown: {
    assetBaseUrl: "/__assets/",
    rawBlocks: ["code-switcher", "snippet-footer"]
  }
}
```

CKEditor's Markdown processor normalizes ordinary Markdown and HTML entities
on save. Docs constructs are preserved across that normalization and stabilize
after the first round trip.

## Development

- `pnpm test` — Vitest browser tests (Chromium via Playwright).
- `pnpm build` — types + npm + browser builds into `dist/`.
- `pnpm start` — Vite dev sample (`sample/`), inspect via `window.editor`.

`tests/fixtures/ckeditor5-editor-types.md` is a pinned excerpt from
`ckeditor/ckeditor5@cb8a815f3ff32998323f530f9b6f8d4fd10448b8` and exercises the
plugins against real documentation markup without network access during tests.
