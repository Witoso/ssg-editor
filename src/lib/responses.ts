import fs from "fs/promises";

import { getImageContentType } from "./images";
import { getAssetContentType } from "./assets";

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function errorResponse(message: string, status: number): Response {
  return jsonResponse({ error: message }, status);
}

export async function imageResponse(
  imagePath: string,
): Promise<Response | null> {
  let image: Uint8Array<ArrayBuffer>;

  try {
    image = new Uint8Array(await fs.readFile(imagePath));
  } catch {
    return null;
  }

  return new Response(image, {
    headers: {
      "Content-Type":
        getImageContentType(imagePath) ?? "application/octet-stream",
      "Content-Length": String(image.byteLength),
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export async function assetResponse(
  assetPath: string,
): Promise<Response | null> {
  let asset: Uint8Array<ArrayBuffer>;

  try {
    asset = new Uint8Array(await fs.readFile(assetPath));
  } catch {
    return null;
  }

  const contentType = getAssetContentType(assetPath);
  const headers: Record<string, string> = {
    "Content-Type": contentType ?? "application/octet-stream",
    "Content-Length": String(asset.byteLength),
    "Cache-Control": "public, max-age=3600",
  };

  if (contentType === "image/svg+xml") {
    headers["Content-Security-Policy"] = "sandbox";
  }

  return new Response(asset, { headers });
}
