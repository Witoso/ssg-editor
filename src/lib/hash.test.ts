import { describe, expect, test } from "vitest";

import { hashContent } from "./hash";

describe("hashContent", () => {
  test("returns the sha256 hex digest of the content", () => {
    expect(hashContent("# Hello")).toBe(
      "01c8de44e04d2f7a304f50963545a2aff58c33e9c44a1f33fdcb978fb224cb74",
    );
  });

  test("returns identical hashes for identical content", () => {
    expect(hashContent("same")).toBe(hashContent("same"));
  });

  test("returns different hashes for different content", () => {
    expect(hashContent("one")).not.toBe(hashContent("two"));
  });
});
