import type { APIRoute } from "astro";
import { subscribeToFileChanges } from "@/lib/watcher";

const HEARTBEAT_MS = 25_000;

/**
 * Server-sent events stream of markdown files changed on disk by something
 * other than this app (an AI agent, git, another editor). The client uses it
 * to refresh a pristine editor or flag a conflict on a dirty one.
 *
 * The opening comment frame flushes the response headers right away, and the
 * heartbeat keeps the idle stream from being torn down (observed in dev: an
 * idle stream with unflushed headers got the whole server "program reloaded"
 * by Vite roughly every 85 seconds, force-reloading the page).
 */
export const GET: APIRoute = ({ request, locals }) => {
  const { targetPath } = locals;
  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    unsubscribe?.();
    unsubscribe = null;
    if (heartbeat !== null) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
  };

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // If the consumer is gone without an abort (or close raced with an
      // enqueue), the next write throws: clean up instead of crashing.
      const send = (frame: string) => {
        try {
          controller.enqueue(encoder.encode(frame));
        } catch {
          cleanup();
        }
      };

      send(": connected\n\n");

      heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);

      unsubscribe = subscribeToFileChanges(targetPath, (relPath, diskHash) => {
        send(`data: ${JSON.stringify({ path: relPath, hash: diskHash })}\n\n`);
      });

      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed by the consumer.
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
};
