import { saveStatus } from "./savingStore.js";

/**
 * Saves the file and resolves with the hash to use as the next `baseHash`.
 *
 * A 409 means the file changed on disk since it was loaded. Conflicts are
 * terminal until the page reloads (reload-only recovery), so this resolves
 * instead of rejecting: a rejection would make the Autosave plugin retry
 * every second against a save that can never succeed.
 */
export async function saveFile(
  filePath: string,
  fileContent: string,
  baseHash: string,
): Promise<string> {
  if (saveStatus.get() === "conflict") {
    return baseHash;
  }

  let response: Response;

  try {
    response = await fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filePath, fileContent, baseHash }),
    });
  } catch (error) {
    saveStatus.set("error");
    throw error;
  }

  if (response.status === 409) {
    saveStatus.set("conflict");
    return baseHash;
  }

  if (!response.ok) {
    saveStatus.set("error");
    throw new Error(`Save failed with status ${response.status}`);
  }

  const { hash } = await response.json();
  saveStatus.set("idle");
  return typeof hash === "string" ? hash : baseHash;
}
