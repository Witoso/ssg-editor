import { describe, expect, test } from "vitest";

import { EDITOR_MODES, isEditorMode, resolveMode } from "./modes";

describe("editor modes", () => {
  test("lists the supported modes", () => {
    expect(EDITOR_MODES).toEqual(["default", "ckeditor5-docs"]);
  });

  test("resolves the first configured mode", () => {
    expect(resolveMode(undefined, "ckeditor5-docs", "default")).toBe(
      "ckeditor5-docs",
    );
  });

  test("uses default when no mode is configured", () => {
    expect(resolveMode()).toBe("default");
  });

  test("rejects unknown modes", () => {
    expect(() => resolveMode("docs")).toThrow(/Unknown editor mode/);
    expect(isEditorMode("docs")).toBe(false);
  });
});
