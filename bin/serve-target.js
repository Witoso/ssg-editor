import { existsSync } from "fs";
import { dirname, join, relative, sep } from "path";

// Works out which folder to serve and which page to open for `ssge <path>`.
//
// A folder is served as-is. For a Markdown file, the served folder is the
// nearest ancestor that holds a `.sserc.js` — the project root, so the
// config, the file tree and docs asset paths all line up — and the page is
// the file's path from there. The search stops at the repository root
// (a folder with `.git`) so a stray config further up isn't picked up.
// Without a config, the file's own folder is served.
export function resolveServeTarget(absolutePath, { isFile }) {
  if (!isFile) {
    return { folderPath: absolutePath, openPagePath: "" };
  }

  const fileFolder = dirname(absolutePath);
  const folderPath = findConfigRoot(fileFolder) ?? fileFolder;
  const openPagePath = `/${relative(folderPath, absolutePath)
    .split(sep)
    .map(encodeURIComponent)
    .join("/")}`;

  return { folderPath, openPagePath };
}

function findConfigRoot(startFolder) {
  let folder = startFolder;

  for (;;) {
    if (existsSync(join(folder, ".sserc.js"))) {
      return folder;
    }

    const parent = dirname(folder);

    if (existsSync(join(folder, ".git")) || parent === folder) {
      return null;
    }

    folder = parent;
  }
}
