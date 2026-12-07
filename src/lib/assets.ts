import path from "path";

import { resolveTargetFilePath } from "./paths";

export const DOCS_ASSET_PREFIX = "/__assets";

const assetContentTypes = new Map([
  [".gif", "image/gif"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
]);

export function getAssetContentType(filePath: string): string | null {
  return assetContentTypes.get(path.extname(filePath).toLowerCase()) ?? null;
}

export function resolveDocsAssetPath({
  targetPath,
  requestPath,
}: {
  targetPath: string;
  requestPath: string;
}): string | null {
  const normalizedRequestPath = `/${requestPath.replace(/^\/+/, "")}`;

  if (!normalizedRequestPath.startsWith(`${DOCS_ASSET_PREFIX}/`)) {
    return null;
  }

  const relativePath = normalizedRequestPath.slice(
    DOCS_ASSET_PREFIX.length + 1,
  );

  if (!relativePath || !getAssetContentType(relativePath)) {
    return null;
  }

  return resolveTargetFilePath(targetPath, relativePath);
}
