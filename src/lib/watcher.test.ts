import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { hashContent } from "./hash";
import {
  recordSelfWrite,
  shouldNotify,
  subscribeToFileChanges,
} from "./watcher";

let targetPath: string;

beforeEach(async () => {
  targetPath = await fs.mkdtemp(path.join(os.tmpdir(), "ssge-watch-"));
});

afterEach(async () => {
  await fs.rm(targetPath, { recursive: true, force: true });
});

describe("shouldNotify", () => {
  test("notifies for files this app never wrote", async () => {
    await fs.writeFile(path.join(targetPath, "external.md"), "# External");

    await expect(shouldNotify(targetPath, "external.md")).resolves.toBe(true);
  });

  test("suppresses the echo of this app's own save", async () => {
    recordSelfWrite("own.md", hashContent("# Ours"));
    await fs.writeFile(path.join(targetPath, "own.md"), "# Ours");

    await expect(shouldNotify(targetPath, "own.md")).resolves.toBe(false);
  });

  test("notifies when the file changed again after our save", async () => {
    recordSelfWrite("changed.md", hashContent("# Ours"));
    await fs.writeFile(
      path.join(targetPath, "changed.md"),
      "# Changed externally",
    );

    await expect(shouldNotify(targetPath, "changed.md")).resolves.toBe(true);
  });

  test("notifies when a file we wrote was deleted externally", async () => {
    recordSelfWrite("deleted.md", hashContent("# Ours"));

    await expect(shouldNotify(targetPath, "deleted.md")).resolves.toBe(true);
  });
});

describe("subscribeToFileChanges", () => {
  test(
    "emits the relative path and disk hash of a changed markdown file, ignoring others",
    { timeout: 10000 },
    async () => {
      const listener = vi.fn();
      const unsubscribe = subscribeToFileChanges(targetPath, listener);

      try {
        await fs.mkdir(path.join(targetPath, "posts"), { recursive: true });
        await fs.writeFile(path.join(targetPath, "image.png"), "not markdown");
        await fs.writeFile(path.join(targetPath, "posts", "note.md"), "# Hi");

        // FSEvents delivery can exceed vi.waitFor's 1s default under load.
        await vi.waitFor(
          () =>
            expect(listener).toHaveBeenCalledWith(
              "posts/note.md",
              hashContent("# Hi"),
            ),
          { timeout: 8000 },
        );
        expect(listener).not.toHaveBeenCalledWith(
          "image.png",
          expect.anything(),
        );
      } finally {
        unsubscribe();
      }
    },
  );
});
