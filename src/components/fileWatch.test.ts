import { afterEach, expect, test, vi } from "vitest";

import { handleExternalChange } from "./fileWatch";
import { saveStatus } from "./savingStore";

const BASE_HASH = "a".repeat(64);
const DISK_HASH = "b".repeat(64);

afterEach(() => {
  saveStatus.set("idle");
});

function change(
  overrides: Partial<Parameters<typeof handleExternalChange>[0]>,
) {
  const reload = vi.fn();
  handleExternalChange({
    changedPath: "posts/hello.md",
    diskHash: DISK_HASH,
    filePath: "posts/hello.md",
    baseHash: BASE_HASH,
    reload,
    ...overrides,
  });
  return reload;
}

test("ignores changes to other files", () => {
  const reload = change({ changedPath: "posts/other.md" });

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("idle");
});

test("ignores events where the disk already matches this session's baseline", () => {
  const reload = change({ diskHash: BASE_HASH });

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("idle");
});

test("ignores an external delete; the next save recreates the file", () => {
  const reload = change({ diskHash: null });

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("idle");
});

test("reloads when the open file changed and everything is saved", () => {
  const reload = change({});

  expect(reload).toHaveBeenCalledOnce();
});

test("flags a conflict instead of reloading when a save is pending", () => {
  saveStatus.set("saving");

  const reload = change({});

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("conflict");
});

test("flags a conflict when saves are currently failing", () => {
  saveStatus.set("error");

  const reload = change({});

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("conflict");
});

test("leaves an existing conflict alone", () => {
  saveStatus.set("conflict");

  const reload = change({});

  expect(reload).not.toHaveBeenCalled();
  expect(saveStatus.get()).toBe("conflict");
});
