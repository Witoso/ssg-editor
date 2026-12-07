import {
  _getModelData,
  ClassicEditor,
  ContextualBalloon,
  Essentials,
  Heading,
  isWidget,
  Markdown,
  Paragraph,
  type ModelElement,
  type ViewElement,
} from "ckeditor5";

import { DocsSnippet } from "../src/index.js";
import type DocsFormView from "../src/docsformview.js";

describe("DocsSnippet", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  beforeEach(async () => {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [Paragraph, Heading, Essentials, Markdown, DocsSnippet],
      toolbar: ["docsSnippet"],
      licenseKey: "GPL",
    });
  });

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  function selectSnippet() {
    const snippet = editor.model.document.getRoot()!.getChild(0);

    editor.model.change((writer) => {
      writer.setSelection(snippet as ModelElement, "on");
    });
  }

  function getForm(): DocsFormView {
    return editor.plugins.get(ContextualBalloon).visibleView as DocsFormView;
  }

  it("should be named", () => {
    expect(DocsSnippet.pluginName).toBe("DocsSnippet");
  });

  describe("round trip", () => {
    it.each([
      [
        "a snippet between paragraphs",
        "before\n\n{@snippet features/placeholder}\n\nafter",
      ],
      ["a document holding only a snippet", "{@snippet features/placeholder}"],
      [
        "a snippet with a layout modifier",
        "{@snippet examples/document-editor wide}",
      ],
      ["two adjacent snippets", "{@snippet a}\n\n{@snippet b}"],
      [
        "a mid-text occurrence stays literal",
        "See {@snippet features/x} inline.",
      ],
    ])("round-trips %s byte-equal", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);

      editor.setData(editor.getData());

      expect(editor.getData()).toBe(content);
    });

    it("upcasts to a docsSnippet element with the path attribute", () => {
      editor.setData("{@snippet features/placeholder}");

      expect(_getModelData(editor.model, { withoutSelection: true })).toBe(
        '<docsSnippet path="features/placeholder"></docsSnippet>',
      );
    });
  });

  describe("widget", () => {
    it("renders as an object widget showing the path", () => {
      editor.setData("{@snippet features/placeholder}");

      const viewElement = editor.editing.view.document
        .getRoot()!
        .getChild(0) as ViewElement;

      expect(isWidget(viewElement)).toBe(true);
      expect(
        document.querySelector(".ck-docs-snippet__path")?.textContent,
      ).toBe("features/placeholder");
    });

    it("is registered as an object in the schema", () => {
      expect(editor.model.schema.isObject("docsSnippet")).toBe(true);
    });
  });

  describe("command", () => {
    it("inserts a snippet at the selection", () => {
      editor.execute("docsSnippet", "features/x");

      expect(editor.getData()).toBe("{@snippet features/x}");
    });

    it("updates the path of the selected snippet", () => {
      editor.setData("{@snippet features/old}");

      selectSnippet();

      editor.execute("docsSnippet", "features/new");

      expect(editor.getData()).toBe("{@snippet features/new}");
    });

    it("exposes the selected snippet path as its value", () => {
      editor.setData("{@snippet features/placeholder}");

      selectSnippet();

      expect(editor.commands.get("docsSnippet")!.value).toBe(
        "features/placeholder",
      );
    });
  });

  describe("UI", () => {
    it("registers the toolbar button", () => {
      expect(editor.ui.componentFactory.has("docsSnippet")).toBe(true);
    });

    it("shows the form when the widget gets selected", () => {
      editor.setData("{@snippet features/placeholder}");

      selectSnippet();

      const form = getForm();

      expect(form).not.toBeNull();
      expect(form.targetInput.fieldView.value).toBe("features/placeholder");
    });

    it("submitting the form updates the path", () => {
      editor.setData("{@snippet features/old}");

      selectSnippet();

      const form = getForm();

      form.targetInput.fieldView.value = "features/new";
      form.fire("submit");

      expect(editor.getData()).toBe("{@snippet features/new}");
    });

    it("hides the form when the selection leaves the widget", () => {
      editor.setData("{@snippet features/placeholder}\n\nAfter.");

      selectSnippet();

      editor.model.change((writer) => {
        writer.setSelection(
          editor.model.document.getRoot()!.getChild(1) as ModelElement,
          "end",
        );
      });

      expect(editor.plugins.get(ContextualBalloon).visibleView).toBeNull();
    });

    it("the toolbar button opens the form and inserts a snippet on submit", () => {
      const button = editor.ui.componentFactory.create("docsSnippet");

      button.fire("execute");

      const form = getForm();

      expect(form).not.toBeNull();

      form.targetInput.fieldView.value = "features/x";
      form.fire("submit");

      expect(editor.getData()).toBe("{@snippet features/x}");
    });
  });
});
