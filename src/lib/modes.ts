export const EDITOR_MODES = ["default", "ckeditor5-docs"] as const;

export type EditorMode = (typeof EDITOR_MODES)[number];

export function isEditorMode(value: unknown): value is EditorMode {
  return EDITOR_MODES.includes(value as EditorMode);
}

/** Returns the first configured mode, validating it against known modes. */
export function resolveMode(...candidates: unknown[]): EditorMode {
  const value = candidates.find(
    (candidate) =>
      candidate !== undefined && candidate !== null && candidate !== "",
  );

  if (value === undefined) {
    return "default";
  }

  if (!isEditorMode(value)) {
    throw new Error(
      `Unknown editor mode "${String(value)}". Expected one of: ${EDITOR_MODES.join(", ")}.`,
    );
  }

  return value;
}
