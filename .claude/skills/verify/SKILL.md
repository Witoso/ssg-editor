---
name: verify
description: Build, launch, and drive ssg-editor end-to-end to verify changes at the real surface (browser + HTTP), including the external-file-change flows.
---

# Verifying ssg-editor changes

## Launch

Two runtimes — verify on the one the change targets, but remember users run
the **production** path via the `ssge` CLI:

- **Production (what `ssge` ships):** `pnpm build` (runs `astro check` +
  `astro build`), then
  `node bin/ssge.js <target-dir> --port <port>` — spawns
  `node dist/server/entry.mjs`. No vite.
- **Dev:** `node scripts/dev.js <target-dir> --port <port>` — `astro dev`
  with `TARGET_PATH` env. Known quirk: with a long-lived SSE connection open
  (`/api/watch`), Astro 6.4 dev logs `[vite] program reload` every ~85s and
  force-reloads the page (upstream dev-only issue; production is clean).
  Don't attribute those reloads to your change without checking production.

Make a disposable target dir with a `posts/hello.md` (frontmatter + body)
in the session scratchpad; never point at a real site. Pick a port that
isn't 4321 — the user often has a real ssge running.

## Drive

- Browser: chrome-devtools MCP. Open `http://localhost:<port>/posts/hello.md`.
  The editable is the `textbox` role element; click it, then `type_text`.
  Autosave fires ~1s after typing (status flips Saved → Saving… → Saved).
- Page-reload detection: set `window.__verifyMarker` via evaluate_script;
  it vanishing proves a reload. Snapshot uid prefixes increment on every
  snapshot — not proof of navigation.
- SSE: `curl -N http://localhost:<port>/api/watch` must print `: connected`
  immediately (unflushed headers = broken stream).
- Save API: POST `/api/save` with `{filePath, fileContent, baseHash}`;
  baseHash is sha256-hex of the content the "editor" loaded
  (`printf '...' | shasum -a 256`). Stale hash → 409, missing → 400,
  match → 200 + new hash.

## Useful scenarios

1. **Pristine external change:** write to the open file from Bash → page
   auto-reloads with new content (wait_for the new text).
2. **Dirty conflict:** `chmod 444` the file, type in the editor (saves 500,
   status "Save failed — retrying"), then `chmod 644 && printf ... >` in one
   command → banner "File changed on disk" + Reload button; disk must still
   hold the external version afterwards.
3. **False-positive probe:** `chmod`/`touch` alone must NOT reload the page
   (content-hash suppression).

## Gotchas

- `fs.watch`/FSEvents can replay recent events to a brand-new watcher —
  a reload that recreates the watcher can loop if notifications aren't
  content-aware.
- The dev-server log for a background launch lands in the task output file;
  `tail -n 0 -f` it with a grep for `program reload|Error|/posts/` to catch
  reload storms. Plain `tail -f` replays old lines — misleading.
