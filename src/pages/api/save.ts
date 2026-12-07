import fs from "fs/promises";
import type { APIRoute } from "astro";
import { resolveMarkdownFilePath } from "@/lib/paths";
import { errorResponse, jsonResponse } from "@/lib/responses";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const content = await request.json();
    const { filePath, fileContent } = content;
    const { targetPath } = locals;

    if (
      typeof filePath !== "string" ||
      filePath.length < 1 ||
      typeof fileContent !== "string"
    ) {
      return errorResponse("File path and content are required.", 400);
    }

    const resolvedFilePath = resolveMarkdownFilePath(targetPath, filePath);

    if (!resolvedFilePath) {
      return errorResponse("Invalid file path.", 400);
    }

    // Saving never creates folders: new files and folders go through
    // /create, which enforces the naming rules. A file deleted while open
    // is recreated as long as its folder still exists.
    // TODO running content through Markdown fixer. (or any CLI?)
    await fs.writeFile(resolvedFilePath, fileContent, "utf-8");

    return jsonResponse({ message: "File saved successfully." });
  } catch (error) {
    if (isMissingFolder(error)) {
      return errorResponse("Folder does not exist.", 404);
    }

    console.error("Error saving file:", error);
    return errorResponse("Failed to save file.", 500);
  }
};

function isMissingFolder(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === "ENOENT";
}
