import fs from "fs/promises";
import path from "path";
import type { APIRoute } from "astro";
import { hashContent } from "@/lib/hash";
import { resolveMarkdownFilePath } from "@/lib/paths";
import { errorResponse, jsonResponse } from "@/lib/responses";
import { recordSelfWrite } from "@/lib/watcher";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const content = await request.json();
    const { filePath, fileContent, baseHash } = content;
    const { targetPath } = locals;

    if (
      typeof filePath !== "string" ||
      filePath.length < 1 ||
      typeof fileContent !== "string" ||
      typeof baseHash !== "string"
    ) {
      return errorResponse(
        "File path, content, and base hash are required.",
        400,
      );
    }

    const resolvedFilePath = resolveMarkdownFilePath(targetPath, filePath);

    if (!resolvedFilePath) {
      return errorResponse("Invalid file path.", 400);
    }

    // Conflict guard: only write over what this editor session loaded.
    // A missing file (deleted or renamed externally mid-session) is allowed
    // through so the in-editor work survives the delete.
    let diskContent: string | null = null;
    try {
      diskContent = await fs.readFile(resolvedFilePath, "utf-8");
    } catch {
      // File is gone; recreate it below.
    }

    if (diskContent !== null && hashContent(diskContent) !== baseHash) {
      return errorResponse("File changed on disk.", 409);
    }

    // Ensure the directory exists
    await fs.mkdir(path.dirname(resolvedFilePath), { recursive: true });

    // Record before writing so the watcher never races the write event.
    recordSelfWrite(filePath, hashContent(fileContent));

    // Write the content to the file
    // TODO running content through Markdown fixer. (or any CLI?)
    await fs.writeFile(resolvedFilePath, fileContent, "utf-8");

    return jsonResponse({
      message: "File saved successfully.",
      hash: hashContent(fileContent),
    });
  } catch (error) {
    console.error("Error saving file:", error);
    return errorResponse("Failed to save file.", 500);
  }
};
