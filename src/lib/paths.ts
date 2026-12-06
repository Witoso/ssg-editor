import fs from "fs";
import path from "path";

export function getTargetPath(): string {
  const targetPath = process.env.TARGET_PATH;

  if (!targetPath) {
    throw new Error(
      "TARGET_PATH is not set. Start the editor with: ssge <path_to_folder>",
    );
  }

  return targetPath;
}

export function resolveTargetFilePath(
  targetPath: string,
  requestedPath: string,
): string | null {
  if (path.isAbsolute(requestedPath)) {
    return null;
  }

  const resolvedTargetPath = path.resolve(targetPath);
  const resolvedFilePath = path.resolve(resolvedTargetPath, requestedPath);

  if (!isWithin(resolvedTargetPath, resolvedFilePath)) {
    return null;
  }

  // Checking the path text isn't enough: a symlink inside the target can
  // point anywhere. Compare where both paths actually lead on disk.
  const realTargetPath = resolveRealPath(resolvedTargetPath);
  const realFilePath = resolveRealPath(resolvedFilePath);

  if (
    !realTargetPath ||
    !realFilePath ||
    !isWithin(realTargetPath, realFilePath)
  ) {
    return null;
  }

  return resolvedFilePath;
}

function isWithin(rootPath: string, candidatePath: string): boolean {
  const relativePath = path.relative(rootPath, candidatePath);

  return (
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

// Resolves symlinks in the longest existing prefix of the path and appends
// the rest, so paths that don't exist yet (new files and folders) still
// resolve. Returns null for a path that exists but can't be resolved — a
// dangling symlink or a loop — because a write would follow it blindly.
function resolveRealPath(absolutePath: string): string | null {
  const missingSegments: string[] = [];
  let existingPath = absolutePath;

  for (;;) {
    try {
      return path.join(
        fs.realpathSync.native(existingPath),
        ...missingSegments,
      );
    } catch {
      if (isPresent(existingPath)) {
        return null;
      }

      const parentPath = path.dirname(existingPath);

      if (parentPath === existingPath) {
        return absolutePath;
      }

      missingSegments.unshift(path.basename(existingPath));
      existingPath = parentPath;
    }
  }
}

function isPresent(filePath: string): boolean {
  try {
    fs.lstatSync(filePath);
    return true;
  } catch {
    return false;
  }
}

export function resolveMarkdownFilePath(
  targetPath: string,
  requestedPath: string,
): string | null {
  const resolvedFilePath = resolveTargetFilePath(targetPath, requestedPath);

  if (!resolvedFilePath?.endsWith(".md")) {
    return null;
  }

  return resolvedFilePath;
}
