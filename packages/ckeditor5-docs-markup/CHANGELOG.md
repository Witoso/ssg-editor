# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Package scaffolding and assumption tests pinning the
  `@ckeditor/ckeditor5-markdown-gfm` behavior the round-trip design relies on.
- `DocsMarkdown` base plugin and `DocsMarkdownDataProcessor`: directive
  registry, markdown pre-pass, and token-based view→markdown round-trip.
- `DocsLink`: full round-trip `{@link target [label]}` editing through the
  standard `Link` model, commands, and toolbar UI.
- `DocsSnippet`: `{@snippet path}` as a minimal card widget with an editable
  path (`docsSnippet` command + toolbar button).
- `DocsImage`: `{@img path [width] alt}` rendered as a real image via
  `imageBlock`; alt/width edits serialize back into the directive. The
  `docsMarkdown.assetBaseUrl` config maps docs paths to servable URLs.
- `DocsInfoBox`: editable, nestable `<info-box>` containers with a type
  dropdown and tab-indented docs-markup serialization.
- `DocsRawBlock`: selectable block and inline widgets for configured custom
  tags and unknown directives, with insertion/editing toolbar controls.
- `DocsRawBlock` also preserves raw HTML that the Markdown processor would
  drop: HTML blocks (`<div>`, `<p><iframe>`, `<details>`, HTML tables,
  `<style>`, …), every `ck:*` component (including self-closing and
  multi-line ones), HTML comments, and inline tags without a Markdown form
  (`<kbd>`, `<abbr>`, `<br>`, …). Inline HTML can be a link label.
- Info boxes, HTML blocks and fenced code nested in list items stay in their
  list item. Info box content indented with spaces is read like tab-indented
  content.
- Bold or italic around a `{@link}` is written around the directive
  (`**{@link a b}**`), not inside its label.
- Supports CKEditor 5 v48 and v49 (peer range `^48.0.0 || ^49.0.0`); the build
  targets ES2023, like CKEditor 5 v49.
- Theme tokens (`--ck-docs-raw-*`, `--ck-docs-snippet-*`, `--ck-docs-info-box-*`)
  declared on `:root, :host`. Raw source and the snippet card default to the
  code block and inline code content tokens, like the frontmatter block.
