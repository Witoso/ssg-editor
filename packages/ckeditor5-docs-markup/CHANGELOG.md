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
