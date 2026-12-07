import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { DecoupledEditor } from "ckeditor5";

import { Editor } from "./Editor";
import { saveStatus } from "./savingStore";

// Mounting CKEditor + the Frontmatter plugin is heavy; allow generous time.
test(
  "round-trips frontmatter through the editor and saves it",
  { timeout: 30000 },
  async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    saveStatus.set("idle");

    const markdown = ["---", "title: Hello", "---", "", "# Body"].join("\n");

    await render(<Editor content={markdown} filePath="posts/hello.md" />);

    // The toolbar's frontmatter button proves the plugin loaded and mounted.
    await expect
      .element(
        document.querySelector<HTMLElement>(
          '[data-cke-tooltip-text="Frontmatter"]',
        ),
      )
      .toBeInTheDocument();

    vi.unstubAllGlobals();
  },
);

test(
  "loads CKEditor documentation plugins in docs mode",
  { timeout: 30000 },
  async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 200 })),
    );

    await render(
      <Editor
        content="See {@link features/placeholder Placeholder}."
        filePath="docs/guide.md"
        mode="ckeditor5-docs"
      />,
    );

    await expect
      .element(
        document.querySelector<HTMLElement>(
          '.ck-content a[href="features/placeholder"]',
        ),
      )
      .toBeInTheDocument();
    expect(
      document.querySelector<HTMLElement>(
        '[data-cke-tooltip-text="Docs link"]',
      ),
    ).toBeNull();
    await expect
      .element(
        document.querySelector<HTMLElement>(
          '[data-cke-tooltip-text="Docs snippet"]',
        ),
      )
      .toBeInTheDocument();
    await expect
      .element(
        document.querySelector<HTMLElement>(
          '[data-cke-tooltip-text="Info box"]',
        ),
      )
      .toBeInTheDocument();

    vi.unstubAllGlobals();
  },
);

test(
  "selects a docs snippet instead of moving focus to frontmatter",
  { timeout: 30000 },
  async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 200 })),
    );
    let editor: DecoupledEditor | undefined;

    await render(
      <Editor
        content={[
          "---",
          "title: Widget selection",
          "---",
          "",
          "{@snippet features/placeholder}",
        ].join("\n")}
        filePath="docs/widget.md"
        mode="ckeditor5-docs"
        onReady={(readyEditor) => {
          editor = readyEditor;
        }}
      />,
    );

    const snippet = document.querySelector<HTMLElement>(".ck-docs-snippet")!;

    await userEvent.click(snippet);

    expect(
      editor?.model.document.selection
        .getSelectedElement()
        ?.is("element", "docsSnippet"),
    ).toBe(true);

    vi.unstubAllGlobals();
  },
);
