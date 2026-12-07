[![npm version](https://badge.fury.io/js/@witoso%2Fssg-editor.svg)](https://badge.fury.io/js/@witoso%2Fssg-editor)

> [!NOTE]
> This is in a beta mode. Things can change 😊

# SSG Editor

A WYSIWYG editor that can power your SSG page. No more remembering how to add a link in Markdown. Use great CKEditor 5 with perfect editing experience.

```
  |-----------------------|-----------------------|
Text editor        ✨ SSG Editor ✨              CMS
```

## Installation

> [!IMPORTANT]
> Node.js 22.23.4 or newer and `npm` (or another package manager) are required.

Run the command in the terminal. `npm` or any other package manager is required.

```sh
npm install -g @witoso/ssg-editor@latest
```

## Usage

Run the command in the terminal to start writing:

```sh
ssge path/to/folder/with/files/to/write
```

Everything runs locally. When you run the command, you should see the local server starting.

```sh
SSG Editor is running at http://localhost:4321
```

Navigate to this page in the browser. Create new files or edit the current markdown ones in this folder.

You can also point `ssge` at a single Markdown file. The editor serves the
file's project folder (the nearest folder above it with a `.sserc.js`, without
going past the repository root) or, without a config, the file's own folder. It
prints a URL that opens the file directly:

```sh
ssge path/to/docs/features/link.md
# With path/to/docs/.sserc.js:
# SSG Editor is running at http://localhost:4321/features/link.md
```

The default port is `4321` and the server only listens on `localhost`. Override
either with a flag (or the `PORT` / `HOST` environment variables, or the config
file below):

```sh
ssge path/to/folder --port 8989 --host 0.0.0.0
```

`--host` is how you expose the editor to other devices on your network; leave it
unset to keep it loopback-only. There is no login, so anyone who can reach the
port can read and change the folder's Markdown files.

### CKEditor 5 documentation mode

Use the opt-in documentation mode when editing the CKEditor 5 repository. It
adds native editing or preservation for `{@link}`, `{@snippet}`, `{@img}`,
`<info-box>`, `<snippet-footer>`, `<code-switcher>`, and unknown directives:

```sh
ssge path/to/ckeditor5/docs --mode ckeditor5-docs
```

The default mode is unchanged. Documentation images referenced by `{@img}` are
served read-only from the edited checkout through the editor's reserved
`/__assets/` route.

## Configuration

SSG Editor reads optional configuration from `.sserc.js` in the edited folder,
falling back to the directory where you run the `ssge` command.

`.sserc.js` is JavaScript and runs when the editor starts, like a
`vite.config.js` would. Only open folders you trust.

```js
export default {
  mode: "ckeditor5-docs",
  port: 8989,
  host: "localhost",
  editor: {
    stylesheets: ["https://example.com/content.css"],
    contentClasses: ["article-content"],
  },
  images: {
    uploadDir: "public/uploads",
    publicPath: "/uploads",
  },
  allowedHosts: ["editor.example.com"],
};
```

`port` and `host` set where the server listens; a `--port` / `--host` flag or
the `PORT` / `HOST` environment variable takes precedence over the config file.
The mode can also be set with `SSG_EDITOR_MODE`; precedence is `--mode`, the
environment variable, `.sserc.js`, then `default`.

Image uploads are written to `uploadDir`, relative to the edited folder. The
editor inserts URLs using `publicPath`. Images are limited to 20 MB.

The editor only answers requests addressed to `localhost`, `127.0.0.1`,
`[::1]`, the `--host` name, or (with `--host 0.0.0.0`) this machine's own
addresses. This blocks DNS rebinding attacks from web pages. If you put the
editor behind a reverse proxy with its own domain, list that domain in
`allowedHosts`.

Hidden files and folders (starting with `.`) and `node_modules` are not shown
in the file tree.

`editor.stylesheets` adds content stylesheets to the editor page, while
`editor.contentClasses` adds the classes their selectors expect around the
editable content. For example, the current CKEditor documentation theme uses
the `b-prose` content class.

## Development

This project uses `pnpm`.

```sh
pnpm install
pnpm run build
```

For local development, `pnpm start` copies `test/fixtures/site` to a temporary
directory and launches Astro against that copy, using the fixture `.sserc.js`
config. This keeps editor autosaves out of Vite's watched project files.

To open an original CKEditor 5 documentation checkout with the docs plugins
and live reload, pass its `docs` directory to the dedicated command:

```sh
pnpm dev:ckeditor5-docs -- /absolute/path/to/ckeditor5/docs
```

The dev server prints its local URL. Open a Markdown file from the sidebar;
source edits in this project reload the editor while saves still target the
provided checkout.

To check that docs mode loses nothing on save, round-trip every page of a
CKEditor 5 checkout through the editor:

```sh
DOCS_CORPUS=/absolute/path/to/ckeditor5 pnpm test:docs-corpus
```

`DOCS_CORPUS` takes a repository (every `docs` folder in it is read) or a
docs folder; separate several with `:`. The test fails when a save drops a
word, a directive or an HTML tag, and reports pages that change again on a
second save. Markdown formatting may still change (entities such as
`&nbsp;` become characters, lists are renumbered, escapes are added). Each
page before and after the save is written to `.vitest/docs-corpus/a` and
`b`, to read with
`git diff --no-index .vitest/docs-corpus/a .vitest/docs-corpus/b`.

## To do

- [ ] More CKEditor 5 plugins (dynamic config?)
- [ ] Tree view of files.
- [ ] Image upload and storage.
- [ ] Page preview?
