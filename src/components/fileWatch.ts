import { saveStatus } from "./savingStore.js";

type ExternalChange = {
  /** Path of the file the watcher reported, relative to the target. */
  changedPath: string;
  /** Hash of the file on disk right now; null when it was deleted. */
  diskHash: string | null;
  /** Path of the file open in this editor session. */
  filePath: string;
  /** This session's current save baseline. */
  baseHash: string;
  reload: () => void;
};

/**
 * Reacts to a file changed on disk by something other than this editor.
 *
 * Only acts when the disk content genuinely differs from this session's
 * baseline: fs watchers report echoes, metadata-only touches, and replay
 * events, and none of those warrant interrupting the user. A deleted file
 * is also ignored — the next save recreates it. With everything saved the
 * disk version simply wins: reload to show it. With unsaved (or unsavable)
 * edits, flip to the conflict banner instead of waiting for the next
 * autosave to be rejected.
 */
export function handleExternalChange({
  changedPath,
  diskHash,
  filePath,
  baseHash,
  reload,
}: ExternalChange): void {
  if (changedPath !== filePath) {
    return;
  }

  if (diskHash === null || diskHash === baseHash) {
    return;
  }

  const status = saveStatus.get();

  if (status === "idle") {
    reload();
    return;
  }

  if (status !== "conflict") {
    saveStatus.set("conflict");
  }
}
