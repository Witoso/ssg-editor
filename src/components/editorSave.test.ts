import { afterEach, expect, test, vi } from "vitest";

import { saveFile } from "./editorSave";
import { saveStatus } from "./savingStore";

const BASE_HASH = "a".repeat(64);
const NEW_HASH = "b".repeat(64);

afterEach(() => {
  vi.unstubAllGlobals();
  saveStatus.set("idle");
});

test("posts the file with its base hash and resolves with the server's new hash", async () => {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify({ hash: NEW_HASH }), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const nextHash = await saveFile("posts/hello.md", "# Hello", BASE_HASH);

  expect(nextHash).toBe(NEW_HASH);
  expect(saveStatus.get()).toBe("idle");
  expect(fetchMock).toHaveBeenCalledWith("/api/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filePath: "posts/hello.md",
      fileContent: "# Hello",
      baseHash: BASE_HASH,
    }),
  });
});

test("reports a conflict without rejecting when the server returns 409", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 409 })),
  );

  const nextHash = await saveFile("posts/hello.md", "# Hello", BASE_HASH);

  expect(nextHash).toBe(BASE_HASH);
  expect(saveStatus.get()).toBe("conflict");
});

test("skips the network entirely while a conflict is pending", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  saveStatus.set("conflict");

  const nextHash = await saveFile("posts/hello.md", "# Hello", BASE_HASH);

  expect(nextHash).toBe(BASE_HASH);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("conflict");
});

test("rejects and reports error when the server returns a failure status", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 500 })),
  );

  await expect(
    saveFile("posts/hello.md", "# Hello", BASE_HASH),
  ).rejects.toThrow();
  expect(saveStatus.get()).toBe("error");
});

test("rejects and reports error when the request itself fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );

  await expect(
    saveFile("posts/hello.md", "# Hello", BASE_HASH),
  ).rejects.toThrow();
  expect(saveStatus.get()).toBe("error");
});
