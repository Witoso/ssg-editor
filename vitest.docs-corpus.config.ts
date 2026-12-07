import { playwright } from "@vitest/browser-playwright";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BrowserCommand } from "vitest/node";
import { defineConfig } from "vitest/config";

// Round-trips every Markdown page of a real CKEditor 5 docs checkout through
// the docs-mode editor. Run with:
//   DOCS_CORPUS=/path/to/ckeditor5 pnpm test:docs-corpus
// The root can be a repository (every `docs` folder in it is read) or a docs
// folder. Several roots can be given, separated by ":".

const OUTPUT_DIR = resolve(import.meta.dirname, ".vitest/docs-corpus");

async function listMarkdown(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });

  return (
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => join(entry.parentPath, entry.name))
      // A repository root works too: only pages under a `docs` folder count.
      .filter((path) => {
        const segments = path.split("/");

        return segments.includes("docs") && !segments.includes("node_modules");
      })
      .sort()
  );
}

const readDocsCorpus: BrowserCommand<[]> = async () => {
  const roots = (process.env.DOCS_CORPUS ?? "").split(":").filter(Boolean);
  const files: { path: string; content: string }[] = [];

  for (const root of roots) {
    for (const path of await listMarkdown(root)) {
      files.push({
        path: join(
          root.split("/").filter(Boolean).at(-1)!,
          relative(root, path),
        ),
        content: await readFile(path, "utf8"),
      });
    }
  }

  return files;
};

// Writes each page before (`a/`) and after (`b/`) the round trip, so the
// changes can be read with `git diff --no-index .vitest/docs-corpus/a .vitest/docs-corpus/b`.
const writeDocsCorpusResult: BrowserCommand<
  [{ path: string; before: string; after: string }[]]
> = async (_context, results) => {
  for (const { path, before, after } of results) {
    for (const [side, content] of [
      ["a", before],
      ["b", after],
    ]) {
      const target = join(OUTPUT_DIR, side, path);

      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
  }
};

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["test/docs-corpus/*.corpus.ts"],
    testTimeout: 30 * 60 * 1000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
      commands: { readDocsCorpus, writeDocsCorpusResult },
    },
  },
});
