export const EDITOR_MODES = ["default", "ckeditor5-docs"];

export function resolveEditorMode(...candidates) {
  const value = candidates.find(
    (candidate) =>
      candidate !== undefined && candidate !== null && candidate !== "",
  );
  const resolved = value ?? "default";

  if (!EDITOR_MODES.includes(resolved)) {
    throw new Error(
      `Unknown editor mode "${String(resolved)}". Expected one of: ${EDITOR_MODES.join(", ")}.`,
    );
  }

  return resolved;
}
