import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import {
  defaultConfig,
  findConfigPath,
  loadConfig,
  normalizeConfig,
} from "./config";

describe("config", () => {
  let tempPath: string;

  beforeEach(async () => {
    tempPath = await fs.mkdtemp(path.join(os.tmpdir(), "ssge-config-"));
  });

  afterEach(async () => {
    await fs.rm(tempPath, { recursive: true, force: true });
  });

  test("returns defaults when no config path is provided", async () => {
    await expect(loadConfig(null)).resolves.toEqual(defaultConfig);
  });

  test("finds .sserc.js in the current working directory", async () => {
    const configPath = path.join(tempPath, ".sserc.js");
    await fs.writeFile(configPath, "export default {};");

    expect(findConfigPath(tempPath)).toBe(configPath);
  });

  test("normalizes image config", () => {
    expect(
      normalizeConfig({
        images: {
          uploadDir: "public/media",
          publicPath: "media/",
        },
      }),
    ).toEqual({
      mode: "default",
      editor: {
        stylesheets: [],
        contentClasses: [],
      },
      images: {
        uploadDir: "public/media",
        publicPath: "/media",
      },
      allowedHosts: [],
    });
  });

  test("keeps only non-empty strings in allowedHosts", () => {
    expect(
      normalizeConfig({ allowedHosts: ["editor.example.com", "", 42] })
        .allowedHosts,
    ).toEqual(["editor.example.com"]);
    expect(normalizeConfig({ allowedHosts: "nope" }).allowedHosts).toEqual([]);
  });

  test("falls back to defaults when the config file is missing", async () => {
    const configPath = path.join(tempPath, ".sserc.js");

    await expect(loadConfig(configPath)).resolves.toEqual(defaultConfig);
  });

  test("falls back to defaults when the config file fails to load", async () => {
    const configPath = path.join(tempPath, ".sserc.js");
    await fs.writeFile(configPath, "export default {;");

    await expect(loadConfig(configPath)).resolves.toEqual(defaultConfig);
  });

  test("reuses the cached config while the file is unchanged", async () => {
    const configPath = path.join(tempPath, ".sserc.js");
    await fs.writeFile(
      configPath,
      "export default { images: { uploadDir: 'a', publicPath: '/a' } };",
    );

    const first = await loadConfig(configPath);
    const second = await loadConfig(configPath);

    expect(second).toBe(first);
  });

  test("reloads the config when the file changes", async () => {
    const configPath = path.join(tempPath, ".sserc.js");
    await fs.writeFile(
      configPath,
      "export default { images: { uploadDir: 'a', publicPath: '/a' } };",
    );

    const first = await loadConfig(configPath);

    await fs.writeFile(
      configPath,
      "export default { images: { uploadDir: 'b', publicPath: '/b' } };",
    );
    const changedTime = new Date(Date.now() + 5000);
    await fs.utimes(configPath, changedTime, changedTime);

    const second = await loadConfig(configPath);

    expect(first.images.uploadDir).toBe("a");
    expect(second.images.uploadDir).toBe("b");
  });

  test("loads ESM config files", async () => {
    const configPath = path.join(tempPath, ".sserc.js");
    await fs.writeFile(
      configPath,
      [
        "export default {",
        "  images: {",
        "    uploadDir: 'static/uploads',",
        "    publicPath: '/uploads'",
        "  }",
        "};",
      ].join("\n"),
    );

    await expect(loadConfig(configPath)).resolves.toEqual({
      mode: "default",
      editor: {
        stylesheets: [],
        contentClasses: [],
      },
      images: {
        uploadDir: "static/uploads",
        publicPath: "/uploads",
      },
      allowedHosts: [],
    });
  });

  test("normalizes a docs editor mode", () => {
    expect(normalizeConfig({ mode: "ckeditor5-docs" }).mode).toBe(
      "ckeditor5-docs",
    );
  });

  test("normalizes editor stylesheets and content classes", () => {
    expect(
      normalizeConfig({
        editor: {
          stylesheets: [" /docs.css ", "", "/docs.css", 42],
          contentClasses: ["b-prose", "invalid class", "docs-content"],
        },
      }),
    ).toMatchObject({
      editor: {
        stylesheets: ["/docs.css"],
        contentClasses: ["b-prose", "docs-content"],
      },
    });
  });
});
