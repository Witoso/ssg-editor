import {
  _getModelData,
  ClassicEditor,
  CodeBlock,
  ContextualBalloon,
  Essentials,
  isWidget,
  Markdown,
  Paragraph,
  type ModelElement,
  type ViewElement,
} from "ckeditor5";

import { DocsRawBlock } from "../src/index.js";
import type DocsFormView from "../src/docsformview.js";

describe("DocsRawBlock", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  async function createEditor(config: Record<string, unknown> = {}) {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [Paragraph, Essentials, CodeBlock, Markdown, DocsRawBlock],
      licenseKey: "GPL",
      ...config,
    });
  }

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  describe("default raw blocks", () => {
    beforeEach(() => createEditor());

    it.each([
      [
        "snippet footer",
        "<snippet-footer>\n\tThis demo presents {@link examples/builds/full-featured-editor more features}.\n</snippet-footer>",
      ],
      [
        "code switcher",
        "<code-switcher>\n```js\nconst value = '{@link untouched}';\n```\n</code-switcher>",
      ],
      [
        "namespaced single-line component",
        "<ck:button id=\"update-placeholder\" variant='secondary'>Update placeholder</ck:button>",
      ],
      [
        "namespaced multiline component",
        "<ck:button-link href='{@link features/link}'>\n\tRead more\n</ck:button-link>",
      ],
    ])("round-trips a %s byte-equal", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);
    });

    it("renders a raw block as a read-only widget", () => {
      editor.setData("<snippet-footer>\n\tFooter.\n</snippet-footer>");

      const viewElement = editor.editing.view.document
        .getRoot()!
        .getChild(0) as ViewElement;

      expect(isWidget(viewElement)).toBe(true);
      expect(String(viewElement.getCustomProperty("widgetLabel"))).toContain(
        "docs raw block",
      );
      expect(_getModelData(editor.model, { withoutSelection: true })).toContain(
        "docsRawBlock",
      );
    });

    it("preserves an unknown inline directive as an inline widget", () => {
      const content = "Click {@icon icons/check.svg Check} to continue.";

      editor.setData(content);

      expect(editor.getData()).toBe(content);
      expect(_getModelData(editor.model, { withoutSelection: true })).toContain(
        '<docsRawInline source="{@icon icons/check.svg Check}"></docsRawInline>',
      );

      const paragraph = editor.editing.view.document
        .getRoot()!
        .getChild(0) as ViewElement;
      const inline = Array.from(paragraph.getChildren()).find((child) =>
        child.is("element", "span"),
      ) as ViewElement;

      expect(isWidget(inline)).toBe(true);
    });

    it("leaves directives inside code fences as code", () => {
      const content = "```txt\n{@unknown value}\n```";

      editor.setData(content);

      expect(editor.getData()).toBe("```plaintext\n{@unknown value}\n```");
      expect(
        _getModelData(editor.model, { withoutSelection: true }),
      ).not.toContain("docsRawInline");
    });
  });

  describe("selection and UI", () => {
    beforeEach(() =>
      createEditor({ toolbar: ["docsRawInline", "docsRawBlock"] }),
    );

    function selectFirstElement() {
      const element = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(element as ModelElement, "on");
      });
    }

    function getForm(): DocsFormView {
      return editor.plugins.get(ContextualBalloon).visibleView as DocsFormView;
    }

    it("registers insertion buttons for both raw widget types", () => {
      expect(editor.ui.componentFactory.has("docsRawInline")).toBe(true);
      expect(editor.ui.componentFactory.has("docsRawBlock")).toBe(true);
    });

    it("inserts and updates an inline raw widget", () => {
      editor.execute("docsRawInline", "{@var first}");
      const paragraph = editor.model.document
        .getRoot()!
        .getChild(0) as ModelElement;
      const inline = paragraph.getChild(0)!;

      editor.model.change((writer) => {
        writer.setSelection(inline as ModelElement, "on");
      });
      editor.execute("docsRawInline", "{@var second}");

      expect(editor.getData()).toBe("{@var second}");
    });

    it("inserts and edits a block raw widget from its form", () => {
      editor.execute("docsRawBlock", "<custom-block></custom-block>");
      selectFirstElement();

      expect(getForm().targetInput.fieldView.value).toBe(
        "<custom-block></custom-block>",
      );

      getForm().targetInput.fieldView.value = "<other-block></other-block>";
      getForm().fire("submit");

      expect(editor.getData()).toBe("<other-block></other-block>");
    });

    it("keeps type-around controls outside the scrolling source element", () => {
      editor.setData("<snippet-footer>\n\tFooter.\n</snippet-footer>");

      const widget = document.querySelector(".ck-docs-raw-block")!;

      expect(
        widget.querySelectorAll(".ck-widget__type-around__button"),
      ).toHaveLength(2);
      expect(
        widget.querySelector(
          ".ck-docs-raw-block__source .ck-widget__type-around__button",
        ),
      ).toBeNull();
    });

    it("shows the native selected-widget state", () => {
      editor.setData("<snippet-footer>\n\tFooter.\n</snippet-footer>");
      selectFirstElement();

      expect(
        document.querySelector(".ck-docs-raw-block.ck-widget_selected"),
      ).not.toBeNull();
    });
  });

  it("supports configured raw block names", async () => {
    await createEditor({ docsMarkdown: { rawBlocks: ["custom-block"] } });
    const content = "<custom-block>\n\tKeep me.\n</custom-block>";

    editor.setData(content);

    expect(editor.getData()).toBe(content);
  });
});
