import {
  _getModelData,
  _setModelData,
  ClassicEditor,
  ContextualBalloon,
  Essentials,
  Heading,
  Italic,
  Bold,
  Code,
  CodeBlock,
  List,
  Markdown,
  Paragraph,
  Plugin,
  type ModelElement,
} from "ckeditor5";
import { Frontmatter } from "@witoso/ckeditor5-frontmatter";

import { DocsLink, DocsMarkdown } from "../src/index.js";
import DocsMarkdownDataProcessor from "../src/docsmarkdowndataprocessor.js";
import type DocsLinkFormView from "../src/docslinkformview.js";

describe("DocsLink", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  async function createEditor(extraPlugins: (typeof Plugin)[] = []) {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [
        Paragraph,
        Heading,
        Essentials,
        Bold,
        Italic,
        Code,
        CodeBlock,
        List,
        Markdown,
        DocsLink,
        ...extraPlugins,
      ],
      toolbar: ["docsLink"],
      licenseKey: "GPL",
    });
  }

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  describe("plugin", () => {
    beforeEach(() => createEditor());

    it("should be named", () => {
      expect(DocsLink.pluginName).toBe("DocsLink");
    });

    it("loads the DocsMarkdown base plugin", () => {
      expect(editor.plugins.get("DocsMarkdown")).toBeInstanceOf(DocsMarkdown);
    });

    it("wraps the data processor", () => {
      expect(editor.data.processor).toBeInstanceOf(DocsMarkdownDataProcessor);
    });
  });

  describe("round trip", () => {
    beforeEach(() => createEditor());

    it.each([
      ["target-only link", "See {@link features/x} now."],
      [
        "API reference target",
        "{@link module:core/editor/editorconfig~EditorConfig#root}",
      ],
      ["target with underscores", "See {@link features/read_only}."],
      ["anchored guide target", "{@link getting-started/setup#anchor}"],
      ["labeled link", "See {@link features/x Custom label} now."],
      [
        "label with inline formatting",
        "Use {@link module:editor/editor~Editor `Editor`} or {@link features/x **bold** label}.",
      ],
      ["link in a heading", "## See {@link features/x label}"],
      ["two links in one paragraph", "{@link a one} and {@link b two}."],
      [
        "link next to formatted text",
        "See _italic_ and {@link features/x label}.",
      ],
      [
        // The `javascript` language id is one CodeBlock knows by default;
        // mapping the docs' short aliases (```js) is editor configuration,
        // not this plugin's job.
        "directives in fenced code stay literal",
        "```javascript\n// {@link features/x}\n```",
      ],
    ])("round-trips %s byte-equal", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);

      editor.setData(editor.getData());

      expect(editor.getData()).toBe(content);
    });

    it("round-trips a link inside a list item", () => {
      editor.setData("- item {@link features/x label}");

      expect(editor.getData()).toContain("item {@link features/x label}");
    });

    it("collapses an explicit label equal to the target to the short form", () => {
      editor.setData("{@link features/x features/x}");

      expect(editor.getData()).toBe("{@link features/x}");
    });

    it("upcasts the directive to a docsLinkTarget text attribute", () => {
      editor.setData("See {@link features/x} now.");

      expect(_getModelData(editor.model, { withoutSelection: true })).toBe(
        '<paragraph>See <$text docsLinkTarget="features/x">features/x</$text> now.</paragraph>',
      );
    });

    it("renders the link with a distinct class in the editing view", () => {
      editor.setData("See {@link features/x} now.");

      const paragraph = editor.editing.view.document
        .getRoot()!
        .getChild(0) as unknown as {
        getChildren(): Iterable<{
          is(type: string, name?: string): boolean;
          hasClass?(name: string): boolean;
        }>;
      };
      const anchor = [...paragraph.getChildren()].find((child) =>
        child.is("element", "a"),
      );

      expect(anchor).toBeDefined();
      expect(anchor!.hasClass!("ck-docs-link")).toBe(true);
    });
  });

  describe("data processor composition", () => {
    it("wraps a custom markdown processor installed by another plugin", async () => {
      class CustomMarkdownProcessorPlugin extends Plugin {
        public static get requires() {
          return [Markdown] as const;
        }

        public afterInit(): void {
          const processor = this.editor.data.processor;

          this.editor.data.processor = {
            toView: (data) =>
              processor.toView(data.replace("{{custom}}", "## Custom")),
            toData: (viewFragment) => processor.toData(viewFragment),
            registerRawContentMatcher: (pattern) =>
              processor.registerRawContentMatcher(pattern),
            useFillerType: (type) => processor.useFillerType(type),
            get skipComments() {
              return processor.skipComments;
            },
            set skipComments(value) {
              processor.skipComments = value;
            },
          };
        }
      }

      await createEditor([CustomMarkdownProcessorPlugin]);

      editor.setData("{{custom}}\n\nSee {@link features/x}.");

      expect(editor.getData()).toBe("## Custom\n\nSee {@link features/x}.");
    });

    it.each([["Frontmatter first"], ["DocsLink first"]])(
      "round-trips frontmatter plus docs links (%s)",
      async (order) => {
        await createEditor(
          order === "Frontmatter first" ? [Frontmatter] : [Frontmatter],
        );

        const content =
          "---\ntitle: Guide\n---\n\nSee {@link features/x Custom label}.";

        editor.setData(content);

        expect(editor.getData()).toBe(content);
      },
    );
  });

  describe("commands", () => {
    beforeEach(() => createEditor());

    it("inserts a target-only link at a collapsed selection", () => {
      _setModelData(editor.model, "<paragraph>Before []</paragraph>");

      editor.execute("docsLink", "features/x");

      expect(editor.getData()).toBe("Before {@link features/x}");
    });

    it("applies the link attribute to a non-collapsed selection", () => {
      _setModelData(editor.model, "<paragraph>Some [label] here.</paragraph>");

      editor.execute("docsLink", "features/y");

      expect(editor.getData()).toBe("Some {@link features/y label} here.");
    });

    it("updates the whole link when executed inside an existing link", () => {
      editor.setData("See {@link features/x Custom label}.");

      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      editor.execute("docsLink", "features/z");

      expect(editor.getData()).toBe("See {@link features/z Custom label}.");
    });

    it("exposes the current target as the command value", () => {
      editor.setData("See {@link features/x label}.");

      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      expect(editor.commands.get("docsLink")!.value).toBe("features/x");
    });

    it("removes the link but keeps the label text on docsUnlink", () => {
      editor.setData("See {@link features/x label}.");

      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      editor.execute("docsUnlink");

      expect(editor.getData()).toBe("See label.");
    });
  });

  describe("UI", () => {
    beforeEach(() => createEditor());

    function setCaretInsideLink() {
      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });
    }

    function getForm(): DocsLinkFormView {
      const balloon = editor.plugins.get(ContextualBalloon);

      return balloon.visibleView as DocsLinkFormView;
    }

    it("registers the toolbar button", () => {
      expect(editor.ui.componentFactory.has("docsLink")).toBe(true);
    });

    it("shows the form with the current target when the caret enters a link", () => {
      editor.setData("See {@link features/x label}.");

      setCaretInsideLink();

      const form = getForm();

      expect(form).not.toBeNull();
      expect(form.targetInput.fieldView.value).toBe("features/x");
    });

    it("hides the form when the caret leaves the link", () => {
      editor.setData("See {@link features/x label}. After");

      setCaretInsideLink();

      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, "end"),
        );
      });

      expect(editor.plugins.get(ContextualBalloon).visibleView).toBeNull();
    });

    it("submitting the form updates the link target", () => {
      editor.setData("See {@link features/x label}.");

      setCaretInsideLink();

      const form = getForm();

      form.targetInput.fieldView.value = "features/changed";
      form.fire("submit");

      expect(editor.getData()).toBe("See {@link features/changed label}.");
      expect(editor.plugins.get(ContextualBalloon).visibleView).toBeNull();
    });

    it("the remove button unlinks", () => {
      editor.setData("See {@link features/x label}.");

      setCaretInsideLink();

      getForm().removeButton.fire("execute");

      expect(editor.getData()).toBe("See label.");
      expect(editor.plugins.get(ContextualBalloon).visibleView).toBeNull();
    });

    it("the toolbar button opens the form for a text selection", () => {
      _setModelData(editor.model, "<paragraph>Some [label] here.</paragraph>");

      const button = editor.ui.componentFactory.create("docsLink");

      button.fire("execute");

      const form = getForm();

      expect(form).not.toBeNull();

      form.targetInput.fieldView.value = "features/x";
      form.fire("submit");

      expect(editor.getData()).toBe("Some {@link features/x label} here.");
    });
  });
});
