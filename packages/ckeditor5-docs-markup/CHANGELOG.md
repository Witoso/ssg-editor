# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Package scaffolding and assumption tests pinning the
  `@ckeditor/ckeditor5-markdown-gfm` behavior the round-trip design relies on.
- `DocsMarkdown` base plugin and `DocsMarkdownDataProcessor`: directive
  registry, markdown pre-pass, and token-based view→markdown round-trip.
- `DocsLink`: full round-trip `{@link target [label]}` editing — native-link
  UX with a balloon form, `docsLink`/`docsUnlink` commands, and a toolbar
  button.
