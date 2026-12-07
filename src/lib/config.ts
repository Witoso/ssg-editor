import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { resolveMode, type EditorMode } from "./modes";

export type SsgEditorConfig = {
  mode: EditorMode;
  editor: {
    stylesheets: string[];
    contentClasses: string[];
  };
  images: {
    uploadDir: string;
    publicPath: string;
  };
  // Extra Host header names to accept, e.g. a reverse proxy's domain.
  allowedHosts: string[];
};

type UserConfig = {
  mode?: unknown;
  editor?: {
    stylesheets?: unknown;
    contentClasses?: unknown;
  };
  images?: {
    uploadDir?: unknown;
    publicPath?: unknown;
  };
  allowedHosts?: unknown;
};

export const defaultConfig: SsgEditorConfig = {
  mode: "default",
  editor: {
    stylesheets: [],
    contentClasses: [],
  },
  images: {
    uploadDir: "assets/images",
    publicPath: "/assets/images",
  },
  allowedHosts: [],
};

export function findConfigPath(cwd: string = process.cwd()): string | null {
  const configPath = path.join(cwd, ".sserc.js");
  return fs.existsSync(configPath) ? configPath : null;
}

const configCache = new Map<
  string,
  { mtimeMs: number; config: SsgEditorConfig }
>();

export async function loadConfig(
  configPath: string | null = process.env.SSG_EDITOR_CONFIG_PATH ??
    findConfigPath(),
): Promise<SsgEditorConfig> {
  if (!configPath) {
    return defaultConfig;
  }

  try {
    const mtimeMs = fs.statSync(configPath).mtimeMs;
    const cached = configCache.get(configPath);

    if (cached && cached.mtimeMs === mtimeMs) {
      return cached.config;
    }

    const configUrl = pathToFileURL(configPath);
    configUrl.searchParams.set("mtime", String(mtimeMs));

    const module = await import(/* @vite-ignore */ configUrl.href);
    const config = normalizeConfig(module.default ?? module);
    configCache.set(configPath, { mtimeMs, config });
    return config;
  } catch (error) {
    console.error(
      `Failed to load config "${configPath}", using defaults:`,
      error,
    );
    return defaultConfig;
  }
}

export function normalizeConfig(userConfig: UserConfig): SsgEditorConfig {
  const uploadDir = stringOrDefault(
    userConfig.images?.uploadDir,
    defaultConfig.images.uploadDir,
  );
  const publicPath = normalizePublicPath(
    stringOrDefault(
      userConfig.images?.publicPath,
      defaultConfig.images.publicPath,
    ),
  );

  return {
    mode: resolveMode(userConfig.mode),
    editor: {
      stylesheets: stringArray(userConfig.editor?.stylesheets),
      contentClasses: stringArray(userConfig.editor?.contentClasses).filter(
        (className) => /^-?[_a-zA-Z]+[_a-zA-Z0-9-]*$/.test(className),
      ),
    },
    images: {
      uploadDir,
      publicPath,
    },
    allowedHosts: Array.isArray(userConfig.allowedHosts)
      ? userConfig.allowedHosts.filter(
          (host): host is string => typeof host === "string" && host !== "",
        )
      : [],
  };
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function stringOrDefault(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

export function normalizePublicPath(publicPath: string): string {
  return `/${publicPath.replace(/^\/+|\/+$/g, "")}`;
}
