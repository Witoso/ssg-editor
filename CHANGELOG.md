# Changelog

All notable changes to `@witoso/ssg-editor` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/).

## Unreleased

- `ssge` now accepts a Markdown file path and prints a URL that opens that file
  directly in the editor. It serves the nearest folder above the file with a
  `.sserc.js` (stopping at the repository root), or the file's own folder
  without one, so the config and the file tree match the project.
  Non-Markdown files are rejected with a clear error.
- Added opt-in `ckeditor5-docs` mode via CLI, environment, or `.sserc.js`.
- Added CKEditor plugins for docs links, snippets, images, editable info boxes,
  configured raw custom tags, and unknown directive preservation.
- Added jailed read-only serving for docs image assets, including sandboxed
  SVG responses.
- Added regression coverage based on a pinned excerpt from the official
  CKEditor 5 documentation repository.
- Added configurable editor content stylesheets/classes through `.sserc.js`.
- Raw documentation source now uses selectable inline/block widgets with
  insertion controls and unclipped block type-around buttons.
- Docs mode no longer drops content on save: raw HTML blocks, `ck:*`
  components, HTML comments, `<kbd>` and other inline tags, nested info boxes
  and linked images all survive. Checked against all 419 pages of the
  CKEditor 5 documentation with the new `pnpm test:docs-corpus`.
- Code blocks keep their fence language (`js`, `ts`, `bash`, `vue`, …)
  instead of saving it as `plaintext`; a fence without a language stays
  without one.
- Headings 4 to 6, inline images and linked images (`[![badge](…)](…)`) are
  supported, so they no longer turn into paragraphs, split paragraphs, or
  lose their link.

## 0.7.0 (2026-12-06)

### Breaking changes

- Requires Node.js 22.23.4 or later (Astro 7's minimum; was 18).
- The editor only answers requests whose `Host` header is a name it serves on
  (see "Fixed"). A reverse proxy with its own domain now gets a 403 until you
  list that domain in the new `allowedHosts` option in `.sserc.js`.
- Saving no longer creates missing folders: new files and folders go through
  the create dialog, which enforces the naming rules.

### Changed

- Upgraded to CKEditor 5 v49 and its refreshed theme, Astro 7 and
  `@witoso/ckeditor5-frontmatter` 2.1. The frontmatter block now looks like a
  code block (light border, rounded corners).
- If the editor crashes, it switches to read-only and the status bar asks you
  to reload. CKEditor 49 dropped the Watchdog that used to restart it quietly;
  read-only keeps a possibly broken document from being autosaved over the
  last good version.
- The file tree hides hidden files and folders (`.git`, `.github`, ...) and
  `node_modules`.
- Image uploads are limited to 20 MB.
- The CLI warns when `--host` exposes the editor on every network interface,
  and starts the server with the same Node.js binary that runs `ssge`.
- `.sserc.js` runs as code when the editor starts; the README now says to
  only open folders you trust.

### Fixed

- Security: a symlink inside the edited folder could be used to read and write
  files outside it. Paths are now checked where they really lead on disk.
- Security: DNS rebinding. A web page could point its own domain at
  `127.0.0.1` and then read and change your files through the editor.
- Two create requests for the same file can no longer race each other.
- Navigating after a flash message no longer throws React `removeChild`
  errors.

## 0.6.0 (2026-06-19)

- Frontmatter blocks now render as a collapsible widget (via
  `@witoso/ckeditor5-frontmatter` 2.0): a toolbar toggles between the collapsed
  `---` / `...` / `---` summary and the full editable content, and the collapsed
  state never affects the saved Markdown.
- Opening a file no longer triggers a spurious save: the content is now passed
  as the editor's initial data instead of via `setData()`, which Autosave
  treated as an edit and immediately wrote back to disk.
- Long file and folder names in the sidebar now truncate to a single line with
  an ellipsis and a hover tooltip, with tighter tree indentation, instead of
  wrapping or forcing horizontal scroll.
- The CLI now refuses to start when the requested port is already in use
  instead of silently drifting to another port.
- Hide the underlying framework's log lines from the CLI output.
- Added a `pre-commit` hook (Husky + lint-staged) that auto-formats and lints
  staged files, preventing formatting/lint failures from reaching CI.

## 0.5.0 (2026-06-12)

- Configurable port and host via `.sserc.js`, the `--port` / `--host` flags,
  and the `PORT` / `HOST` environment variables.
- Editor config extraction, static empty state, accessible status region, and
  keyboard tree navigation.
- Moved the `ckeditor5-frontmatter` plugin into this repo as a workspace
  package (`packages/ckeditor5-frontmatter`).
