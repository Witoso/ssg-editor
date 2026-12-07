import { defineMiddleware } from "astro:middleware";

import { loadConfig } from "@/lib/config";
import { DOCS_ASSET_PREFIX, resolveDocsAssetPath } from "@/lib/assets";
import { getAllowedHostnames, isAllowedHost } from "@/lib/hosts";
import { resolvePublicImagePath } from "@/lib/images";
import { getTargetPath } from "@/lib/paths";
import { resolveMode } from "@/lib/modes";
import { assetResponse, imageResponse } from "@/lib/responses";

// Fail fast at boot instead of erroring on every request.
getTargetPath();

export const onRequest = defineMiddleware(async (context, next) => {
  const config = await loadConfig();

  // Before anything reads or writes the target folder: reject requests
  // addressed to a hostname we don't serve on (DNS rebinding).
  if (
    !isAllowedHost(
      context.request.headers.get("host"),
      getAllowedHostnames(undefined, undefined, config.allowedHosts),
    )
  ) {
    return new Response("Forbidden: unexpected Host header.", { status: 403 });
  }

  context.locals.targetPath = getTargetPath();
  context.locals.config = config;
  context.locals.mode = resolveMode(
    process.env.SSG_EDITOR_MODE,
    context.locals.config.mode,
  );

  let requestPath: string;

  try {
    requestPath = decodeURIComponent(context.url.pathname);
  } catch {
    return new Response(null, { status: 400, statusText: "Bad request" });
  }

  if (requestPath.startsWith(`${DOCS_ASSET_PREFIX}/`)) {
    const assetPath = resolveDocsAssetPath({
      targetPath: context.locals.targetPath,
      requestPath,
    });

    return assetPath
      ? ((await assetResponse(assetPath)) ??
          new Response(null, { status: 404 }))
      : new Response(null, { status: 404 });
  }

  // Uploaded images live under the configured public path; serve them here
  // so the page routes only deal with markdown.
  const imagePath = resolvePublicImagePath({
    targetPath: context.locals.targetPath,
    uploadDir: context.locals.config.images.uploadDir,
    publicPath: context.locals.config.images.publicPath,
    requestPath,
  });

  if (imagePath) {
    return (
      (await imageResponse(imagePath)) ?? new Response(null, { status: 404 })
    );
  }

  return next();
});
