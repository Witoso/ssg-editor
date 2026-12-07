import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import {
  getTargetPath,
  resolveMarkdownFilePath,
  resolveTargetFilePath,
} from "./paths";

describe("getTargetPath", () => {
  let previousTargetPath: string | undefined;

  beforeEach(() => {
    previousTargetPath = process.env.TARGET_PATH;
  });

  afterEach(() => {
    if (previousTargetPath === undefined) {
      delete process.env.TARGET_PATH;
    } else {
      process.env.TARGET_PATH = previousTargetPath;
    }
  });

  test("returns the configured target path", () => {
    process.env.TARGET_PATH = "/tmp/site";

    expect(getTargetPath()).toBe("/tmp/site");
  });

  test("throws a helpful error when TARGET_PATH is missing", () => {
    delete process.env.TARGET_PATH;

    expect(() => getTargetPath()).toThrow(/TARGET_PATH/);
  });
});

describe("resolveTargetFilePath", () => {
  const targetPath = path.join(path.sep, "tmp", "site");

  test("allows files inside the target path", () => {
    expect(resolveTargetFilePath(targetPath, "posts/hello.md")).toBe(
      path.join(targetPath, "posts", "hello.md"),
    );
  });

  test("allows the target directory itself", () => {
    expect(resolveTargetFilePath(targetPath, "")).toBe(targetPath);
  });

  test("rejects parent directory traversal", () => {
    expect(resolveTargetFilePath(targetPath, "../outside.md")).toBeNull();
  });

  test("rejects absolute paths outside the target path", () => {
    expect(
      resolveTargetFilePath(
        targetPath,
        path.join(path.sep, "tmp", "outside.md"),
      ),
    ).toBeNull();
  });

  test("rejects absolute paths even when they point inside the target path", () => {
    expect(
      resolveTargetFilePath(targetPath, path.join(targetPath, "post.md")),
    ).toBeNull();
  });

  test("does not confuse sibling directories with the target path", () => {
    expect(
      resolveTargetFilePath(
        targetPath,
        path.join(path.sep, "tmp", "site-copy", "post.md"),
      ),
    ).toBeNull();
  });

  test("allows names that merely start with two dots", () => {
    expect(resolveTargetFilePath(targetPath, "..notes.md")).toBe(
      path.join(targetPath, "..notes.md"),
    );
  });
});

describe("resolveTargetFilePath with symlinks", () => {
  let tempPath: string;
  let targetPath: string;
  let outsidePath: string;

  beforeEach(async () => {
    tempPath = await fs.mkdtemp(path.join(os.tmpdir(), "ssge-paths-"));
    targetPath = path.join(tempPath, "target");
    outsidePath = path.join(tempPath, "outside");
    await fs.mkdir(path.join(targetPath, "posts"), { recursive: true });
    await fs.mkdir(outsidePath);
    await fs.writeFile(path.join(outsidePath, "secret.md"), "secret");
  });

  afterEach(async () => {
    await fs.rm(tempPath, { recursive: true, force: true });
  });

  test("rejects files reached through a directory symlink that leaves the target", async () => {
    await fs.symlink(outsidePath, path.join(targetPath, "linked"));

    expect(resolveTargetFilePath(targetPath, "linked/secret.md")).toBeNull();
    expect(resolveTargetFilePath(targetPath, "linked/new.md")).toBeNull();
    expect(
      resolveTargetFilePath(targetPath, "linked/new-folder/new.md"),
    ).toBeNull();
  });

  test("rejects a file symlink that points outside the target", async () => {
    await fs.symlink(
      path.join(outsidePath, "secret.md"),
      path.join(targetPath, "secret.md"),
    );

    expect(resolveTargetFilePath(targetPath, "secret.md")).toBeNull();
  });

  test("rejects a dangling symlink, which a write would follow outside", async () => {
    await fs.symlink(
      path.join(outsidePath, "missing.md"),
      path.join(targetPath, "dangling.md"),
    );

    expect(resolveTargetFilePath(targetPath, "dangling.md")).toBeNull();
  });

  test("allows symlinks that stay inside the target", async () => {
    await fs.symlink(
      path.join(targetPath, "posts"),
      path.join(targetPath, "articles"),
    );

    expect(resolveTargetFilePath(targetPath, "articles/hello.md")).toBe(
      path.join(targetPath, "articles", "hello.md"),
    );
  });

  test("allows new files when the target itself is reached via a symlink", async () => {
    const linkedTargetPath = path.join(tempPath, "target-link");
    await fs.symlink(targetPath, linkedTargetPath);

    expect(resolveTargetFilePath(linkedTargetPath, "posts/new.md")).toBe(
      path.join(linkedTargetPath, "posts", "new.md"),
    );
  });
});

describe("resolveMarkdownFilePath", () => {
  const targetPath = path.join(path.sep, "tmp", "site");

  test("allows markdown files inside the target path", () => {
    expect(resolveMarkdownFilePath(targetPath, "posts/hello.md")).toBe(
      path.join(targetPath, "posts", "hello.md"),
    );
  });

  test("rejects non-markdown files", () => {
    expect(resolveMarkdownFilePath(targetPath, "posts/hello.txt")).toBeNull();
  });

  test("rejects markdown files outside the target path", () => {
    expect(resolveMarkdownFilePath(targetPath, "../outside.md")).toBeNull();
  });
});
