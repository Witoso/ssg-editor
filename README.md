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
> `npm` or any other package manager is required.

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

The default port is `4321` and the server only listens on `localhost`. Override
either with a flag (or the `PORT` / `HOST` environment variables, or the config
file below):

```sh
ssge path/to/folder --port 8989 --host 0.0.0.0
```

`--host` is how you expose the editor to other devices on your network; leave it
unset to keep it loopback-only. There is no login, so anyone who can reach the
port can read and change the folder's Markdown files.

## Configuration

SSG Editor reads optional configuration from `.sserc.js` in the edited folder,
falling back to the directory where you run the `ssge` command.

`.sserc.js` is JavaScript and runs when the editor starts, like a
`vite.config.js` would. Only open folders you trust.

```js
export default {
  port: 8989,
  host: "localhost",
  images: {
    uploadDir: "public/uploads",
    publicPath: "/uploads",
  },
  allowedHosts: ["editor.example.com"],
};
```

`port` and `host` set where the server listens; a `--port` / `--host` flag or
the `PORT` / `HOST` environment variable takes precedence over the config file.

Image uploads are written to `uploadDir`, relative to the edited folder. The
editor inserts URLs using `publicPath`. Images are limited to 20 MB.

The editor only answers requests addressed to `localhost`, `127.0.0.1`,
`[::1]`, the `--host` name, or (with `--host 0.0.0.0`) this machine's own
addresses. This blocks DNS rebinding attacks from web pages. If you put the
editor behind a reverse proxy with its own domain, list that domain in
`allowedHosts`.

Hidden files and folders (starting with `.`) and `node_modules` are not shown
in the file tree.

## Development

This project uses `pnpm`.

```sh
pnpm install
pnpm run build
```

For local development, `pnpm start` copies `test/fixtures/site` to a temporary
directory and launches Astro against that copy, using the fixture `.sserc.js`
config. This keeps editor autosaves out of Vite's watched project files.

## To do

- [ ] More CKEditor 5 plugins (dynamic config?)
- [ ] Tree view of files.
- [ ] Image upload and storage.
- [ ] Page preview?
