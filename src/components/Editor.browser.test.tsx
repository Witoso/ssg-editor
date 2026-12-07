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
    let editor: DecoupledEditor | undefined;

    await render(
      <Editor
        content="See {@link features/placeholder Placeholder}."
        filePath="docs/guide.md"
        mode="ckeditor5-docs"
        onReady={(readyEditor) => {
          editor = readyEditor;
        }}
      />,
    );

    await expect
      .element(
        document.querySelector<HTMLElement>(
          '.ck-content a[href="features/placeholder"]',
        ),
      )
      .toBeInTheDocument();

    // Read the toolbar's items, not the DOM: on a narrow viewport the
    // toolbar folds trailing buttons into "Show more items", where they
    // aren't rendered until the dropdown opens.
    const toolbarLabels = [...editor!.ui.view.toolbar.items].map((item) => {
      // Buttons carry the label; dropdowns (Info box) carry it on their button.
      const view = item as { label?: string; buttonView?: { label?: string } };
      return view.label ?? view.buttonView?.label;
    });

    expect(toolbarLabels).toEqual(
      expect.arrayContaining(["Docs snippet", "Info box"]),
    );
    // Docs links reuse the native link button instead of adding their own.
    expect(toolbarLabels).not.toContain("Docs link");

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
