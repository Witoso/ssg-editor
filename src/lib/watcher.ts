import { watch, type FSWatcher } from "fs";
import fs from "fs/promises";
import path from "path";

import { hashContent } from "./hash";

type ChangeListener = (relPath: string, diskHash: string | null) => void;

const listeners = new Set<ChangeListener>();
// Relative path -> sha256 of the last content this app wrote there. Used to
// tell our own save echoes apart from genuinely external changes.
const selfWrites = new Map<string, string>();

let watcher: FSWatcher | null = null;
let watchedPath: string | null = null;

export function recordSelfWrite(relPath: string, hash: string): void {
  selfWrites.set(normalize(relPath), hash);
}

/**
 * A change event is worth notifying about unless the file on disk holds
 * exactly what this app last wrote there (the echo of our own save).
 */
export async function shouldNotify(
  targetPath: string,
  relPath: string,
): Promise<boolean> {
  const lastWritten = selfWrites.get(normalize(relPath));

  if (!lastWritten) {
    return true;
  }

  const diskHash = await readDiskHash(targetPath, relPath);

  // A missing file we once wrote is an external change.
  return diskHash !== lastWritten;
}

/** Hash of the file's current content, or null when it cannot be read. */
async function readDiskHash(
  targetPath: string,
  relPath: string,
): Promise<string | null> {
  try {
    const diskContent = await fs.readFile(
      path.join(targetPath, relPath),
      "utf-8",
    );
    return hashContent(diskContent);
  } catch {
    return null;
  }
}

/**
 * Subscribes to external changes of markdown files under `targetPath`.
 * Returns an unsubscribe function; the underlying fs watcher is started
 * lazily with the first subscriber and closed with the last one.
 */
export function subscribeToFileChanges(
  targetPath: string,
  listener: ChangeListener,
): () => void {
  ensureWatcher(targetPath);
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      watcher?.close();
      watcher = null;
      watchedPath = null;
    }
  };
}

function ensureWatcher(targetPath: string): void {
  if (watcher && watchedPath === targetPath) {
    return;
  }

  watcher?.close();
  watcher = watch(targetPath, { recursive: true }, (_eventType, filename) => {
    if (!filename) {
      return;
    }

    const relPath = normalize(filename);

    if (!relPath.endsWith(".md")) {
      return;
    }

    void readDiskHash(targetPath, relPath).then((diskHash) => {
      // The echo of our own save: the disk holds exactly what we wrote.
      if (diskHash !== null && diskHash === selfWrites.get(relPath)) {
        return;
      }
      for (const notifyListener of listeners) {
        notifyListener(relPath, diskHash);
      }
    });
  });
  watchedPath = targetPath;
}

function normalize(relPath: string): string {
  return relPath.split(path.sep).join("/");
}
