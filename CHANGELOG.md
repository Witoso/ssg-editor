# Changelog

All notable changes to `@witoso/ssg-editor` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/).

## Unreleased

- Saves no longer overwrite files changed on disk by another tool (e.g. an AI
  agent editing in the background): every save now carries the hash of the
  content the editor loaded, the server rejects the write on a mismatch, and
  the editor shows a "File changed on disk" banner with a Reload action. A file
  deleted externally mid-session is recreated on the next save so in-editor
  work survives.
- The editor now watches the opened folder and reacts to background changes
  live: with everything saved, the page reloads to show the new content; with
  unsaved edits, the conflict banner appears immediately. Change notifications
  are content-hash based, so save echoes, `touch`/`chmod`, and fs-event
  replays don't cause spurious reloads.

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
