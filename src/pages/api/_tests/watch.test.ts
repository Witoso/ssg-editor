import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, expect, test } from "vitest";

import { defaultConfig } from "@/lib/config";
import { hashContent } from "@/lib/hash";

import { GET } from "../watch";

let targetPath: string;

beforeEach(async () => {
  targetPath = await fs.mkdtemp(path.join(os.tmpdir(), "ssge-sse-"));
});

afterEach(async () => {
  await fs.rm(targetPath, { recursive: true, force: true });
});

test(
  "streams an SSE event when a markdown file changes externally",
  { timeout: 10000 },
  async () => {
    const abort = new AbortController();
    const response = await GET({
      request: new Request("http://localhost/api/watch", {
        signal: abort.signal,
      }),
      locals: { targetPath, config: defaultConfig },
    } as unknown as Parameters<typeof GET>[0]);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream");

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    try {
      // The first frame must arrive immediately: without it the response
      // headers never flush and idle timeouts tear the stream down.
      const opening = await reader.read();
      expect(decoder.decode(opening.value)).toBe(": connected\n\n");

      // Give the fs watcher a beat to establish before the external write.
      await new Promise((resolve) => setTimeout(resolve, 100));
      await fs.writeFile(path.join(targetPath, "note.md"), "# New", "utf-8");

      const { value } = await reader.read();
      expect(decoder.decode(value)).toBe(
        `data: {"path":"note.md","hash":"${hashContent("# New")}"}\n\n`,
      );
    } finally {
      abort.abort();
      await reader.cancel().catch(() => {});
    }
  },
);
