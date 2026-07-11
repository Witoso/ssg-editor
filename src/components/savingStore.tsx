import { atom } from "nanostores";

export type SaveStatus = "idle" | "saving" | "error" | "conflict";

export const saveStatus = atom<SaveStatus>("idle");
