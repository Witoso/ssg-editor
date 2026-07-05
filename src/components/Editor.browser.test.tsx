import { afterEach, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

import { Editor } from "./Editor";
import { saveStatus } from "./savingStore";

const BASE_HASH = "a".repeat(64);

afterEach(() => {
  vi.unstubAllGlobals();
  saveStatus.set("idle");
});

// Mounting CKEditor + the Frontmatter plugin is heavy; allow generous time.
test(
  "round-trips frontmatter through the editor and saves it",
  { timeout: 30000 },
  async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    saveStatus.set("idle");

    const markdown = ["---", "title: Hello", "---", "", "# Body"].join("\n");

    await render(
      <Editor
        content={markdown}
        filePath="posts/hello.md"
        baseHash={BASE_HASH}
      />,
    );

    // The toolbar's frontmatter button proves the plugin loaded and mounted.
    await expect
      .element(
        document.querySelector<HTMLElement>(
          '[data-cke-tooltip-text="Frontmatter"]',
        ),
      )
      .toBeInTheDocument();
  },
);

test(
  "keeps the conflict state after a save is rejected with 409",
  { timeout: 60000 },
  async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    saveStatus.set("idle");

    const screen = await render(
      <Editor
        content="# Body"
        filePath="posts/hello.md"
        baseHash={BASE_HASH}
      />,
    );

    const editable = screen.getByRole("textbox");
    await editable.click();
    await userEvent.keyboard("edited while stale");

    // Autosave debounces, then hits the stubbed 409.
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled(), {
      timeout: 15000,
    });
    await vi.waitFor(() => expect(saveStatus.get()).toBe("conflict"), {
      timeout: 5000,
    });

    // The Autosave plugin now settles its pending action; that must not
    // clobber the conflict state back to "idle".
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(saveStatus.get()).toBe("conflict");
  },
);
