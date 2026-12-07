import path from "path";
import { describe, expect, test } from "vitest";

import { getAssetContentType, resolveDocsAssetPath } from "./assets";

describe("docs assets", () => {
  const targetPath = path.join(path.sep, "tmp", "ckeditor5");

  test("resolves supported images inside the target checkout", () => {
    expect(
      resolveDocsAssetPath({
        targetPath,
        requestPath: "/__assets/assets/img/editor.png",
      }),
    ).toBe(path.join(targetPath, "assets", "img", "editor.png"));
  });

  test("rejects traversal and unsupported files", () => {
    expect(
      resolveDocsAssetPath({
        targetPath,
        requestPath: "/__assets/../secret.png",
      }),
    ).toBeNull();
    expect(
      resolveDocsAssetPath({
        targetPath,
        requestPath: "/__assets/scripts/app.js",
      }),
    ).toBeNull();
  });

  test("supports raster images and SVG", () => {
    expect(getAssetContentType("image.jpeg")).toBe("image/jpeg");
    expect(getAssetContentType("diagram.svg")).toBe("image/svg+xml");
    expect(getAssetContentType("notes.md")).toBeNull();
  });
});
