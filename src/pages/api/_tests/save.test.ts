import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { defaultConfig } from "@/lib/config";
import { hashContent } from "@/lib/hash";
import { shouldNotify } from "@/lib/watcher";

import { POST } from "../save";

describe("/save", () => {
  let tempPath: string;
  let targetPath: string;

  beforeEach(async () => {
    tempPath = await fs.mkdtemp(path.join(os.tmpdir(), "ssge-save-"));
    targetPath = path.join(tempPath, "target");
  });

  afterEach(async () => {
    await fs.rm(tempPath, { recursive: true, force: true });
  });

  test("writes the content and returns its hash when baseHash matches the file on disk", async () => {
    const filePath = await writeTargetFile(
      targetPath,
      "posts/hello.md",
      "# Original",
    );

    const response = await save(targetPath, {
      filePath: "posts/hello.md",
      fileContent: "# Updated",
      baseHash: hashContent("# Original"),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    await expect(fs.readFile(filePath, "utf-8")).resolves.toBe("# Updated");
    await expect(response.json()).resolves.toEqual({
      message: "File saved successfully.",
      hash: hashContent("# Updated"),
    });
  });

  test("returns 409 and leaves the file untouched when it changed on disk since it was loaded", async () => {
    const filePath = await writeTargetFile(
      targetPath,
      "posts/hello.md",
      "# Changed by another tool",
    );

    const response = await save(targetPath, {
      filePath: "posts/hello.md",
      fileContent: "# Edited in the browser",
      baseHash: hashContent("# What the editor loaded"),
    });

    expect(response.status).toBe(409);
    await expect(fs.readFile(filePath, "utf-8")).resolves.toBe(
      "# Changed by another tool",
    );
  });

  test("records its own write so the watcher does not report it as external", async () => {
    await writeTargetFile(targetPath, "posts/echo.md", "# Original");

    await save(targetPath, {
      filePath: "posts/echo.md",
      fileContent: "# Updated",
      baseHash: hashContent("# Original"),
    });

    await expect(shouldNotify(targetPath, "posts/echo.md")).resolves.toBe(
      false,
    );
  });

  test("recreates the file when it was deleted externally mid-session", async () => {
    const filePath = path.join(targetPath, "posts", "hello.md");

    const response = await save(targetPath, {
      filePath: "posts/hello.md",
      fileContent: "# Survives the delete",
      baseHash: hashContent("# What the editor loaded"),
    });

    expect(response.status).toBe(200);
    await expect(fs.readFile(filePath, "utf-8")).resolves.toBe(
      "# Survives the delete",
    );
  });

  test("rejects a save without a baseHash", async () => {
    const filePath = await writeTargetFile(
      targetPath,
      "posts/hello.md",
      "# Original",
    );

    const response = await save(targetPath, {
      filePath: "posts/hello.md",
      fileContent: "# Updated",
    });

    expect(response.status).toBe(400);
    await expect(fs.readFile(filePath, "utf-8")).resolves.toBe("# Original");
  });

  test("rejects absolute file paths", async () => {
    const filePath = path.join(targetPath, "posts", "hello.md");
    const response = await save(targetPath, {
      filePath,
      fileContent: "# Hello",
      baseHash: hashContent(""),
    });

    await expect(fs.stat(filePath)).rejects.toMatchObject({ code: "ENOENT" });
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    await expect(response.json()).resolves.toEqual({
      error: "Invalid file path.",
    });
  });

  test("rejects writes outside the target path", async () => {
    const filePath = path.join(tempPath, "outside.md");
    const response = await save(targetPath, {
      filePath,
      fileContent: "# Outside",
      baseHash: hashContent(""),
    });

    await expect(fs.stat(filePath)).rejects.toMatchObject({ code: "ENOENT" });
    expect(response.status).toBe(400);
  });
});

async function writeTargetFile(
  targetPath: string,
  relativePath: string,
  content: string,
): Promise<string> {
  const filePath = path.join(targetPath, relativePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, "utf-8");
  return filePath;
}

function save(targetPath: string, body: Record<string, unknown>) {
  return POST({
    request: new Request("http://localhost/api/save", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    locals: { targetPath, config: defaultConfig },
  } as unknown as Parameters<typeof POST>[0]);
}
