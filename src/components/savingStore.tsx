import { atom } from "nanostores";

export type SaveStatus = "idle" | "saving" | "error" | "crashed";

export const saveStatus = atom<SaveStatus>("idle");

// Once the editor has crashed it stays read-only until a reload, so a save
// that was still in flight must not flip the status back to "Saved".
export function setSaveStatus(status: SaveStatus): void {
  if (saveStatus.get() !== "crashed") {
    saveStatus.set(status);
  }
}
