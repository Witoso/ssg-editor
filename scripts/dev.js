#!/usr/bin/env node

import { spawn } from "child_process";
import { cpSync, existsSync, rmSync } from "fs";
import { tmpdir } from "os";
import { dirname, join, resolve } from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { resolveEditorMode } from "../bin/editor-modes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootPath = resolve(__dirname, "..");
const astroEntry = join(rootPath, "node_modules", "astro", "bin", "astro.mjs");
const fixturePath = join(rootPath, "test", "fixtures", "site");
const devTargetPath = join(tmpdir(), "ssg-editor-dev-site");
const args = process.argv.slice(2);
const forwardedArgs = args.filter((argument) => argument !== "--");
const cliMode = takeFlagValue(forwardedArgs, "--mode");
const hasTargetArg = forwardedArgs[0] && !forwardedArgs[0].startsWith("-");
const targetPath = resolve(
  hasTargetArg ? forwardedArgs[0] : prepareDevTargetPath(),
);
const astroArgs = hasTargetArg ? forwardedArgs.slice(1) : forwardedArgs;
const configPath = join(targetPath, ".sserc.js");

if (!existsSync(targetPath)) {
  console.error(`The path "${targetPath}" does not exist`);
  process.exit(1);
}

if (cliMode === "") {
  console.error(
    "Please provide an editor mode: pnpm dev -- --mode ckeditor5-docs",
  );
  process.exit(1);
}

const config = await loadConfig(configPath);
let mode;

try {
  mode = resolveEditorMode(cliMode, process.env.SSG_EDITOR_MODE, config.mode);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

console.log(`Starting SSG Editor dev server for folder: ${targetPath}`);
console.log(`Editor mode: ${mode}`);

if (existsSync(configPath)) {
  console.log(`Using config: ${configPath}`);
}

const server = spawn(process.execPath, [astroEntry, "dev", ...astroArgs], {
  env: {
    ...process.env,
    TARGET_PATH: targetPath,
    SSG_EDITOR_CONFIG_PATH: existsSync(configPath) ? configPath : "",
    SSG_EDITOR_MODE: mode,
  },
  stdio: "inherit",
});

process.on("SIGINT", () => {
  server.kill();
  process.exit();
});

process.on("SIGTERM", () => {
  server.kill();
  process.exit();
});

function prepareDevTargetPath() {
  rmSync(devTargetPath, { recursive: true, force: true });
  cpSync(fixturePath, devTargetPath, { recursive: true });
  return devTargetPath;
}

function takeFlagValue(values, flag) {
  const index = values.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  const value = values[index + 1] ?? "";
  values.splice(index, 2);
  return value;
}

async function loadConfig(configPath) {
  if (!existsSync(configPath)) {
    return {};
  }

  try {
    const module = await import(pathToFileURL(configPath).href);
    return module.default ?? module ?? {};
  } catch (error) {
    console.error(`Failed to load config "${configPath}":`, error);
    return {};
  }
}
