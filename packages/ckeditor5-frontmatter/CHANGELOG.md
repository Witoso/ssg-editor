# Changelog

## 2.1.0 (2026-12-06)

### Changed

- Supports CKEditor 5 v49 (peer range `^48.0.0 || ^49.0.0`); the build now targets ES2023, like CKEditor 5 v49.
- The frontmatter block follows the refreshed v49 theme: its defaults now come from the code block content tokens (`--ck-content-code-block-*`), so it gets the same background, border, radius and text color as a code block. Overriding those tokens restyles both. New `--ck-frontmatter-text-color` and `--ck-frontmatter-border-radius` tokens.
- The `--ck-frontmatter-*` tokens are declared on `:root, :host`, so they resolve when the editor runs inside a shadow root.
- `--ck-frontmatter-border-focus` now defaults to `--ck-frontmatter-border`, so focusing the block keeps its border.

### Fixed

- `--ck-frontmatter-box-shadow` had no effect: the stylesheet read a misspelled `--ck-frontmatter-border-shadow`.

## 2.0.0 (2026-06-19)

### Breaking changes

- The `frontmatter` configuration is now an object. The previous Map of default fields moved to its `defaults` property: `frontmatter: { defaults: new Map( [ ... ] ) }`.

### Added

- A `FrontmatterToolbar` plugin (opt-in). When loaded, the frontmatter becomes a widget that renders collapsed (`---` / `...` / `---`) by default. A widget toolbar — shown whenever the frontmatter is selected or being edited — toggles between collapsed and expanded. The collapsed state is editing-only and does not affect the data output.

### Fixed

- Pasting multi-block content (e.g. several paragraphs) into the frontmatter no longer splits it. Clipboard input targeting the frontmatter is inserted as plain text with soft breaks.
- Hardened the schema: block elements are no longer allowed inside the frontmatter container, the container is only allowed at the document root, and editing operations no longer leak content across the frontmatter boundary (backspace/forward-delete merges, select-all).

## 1.0.0 (2026-06-07)

- First stable release.
