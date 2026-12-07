import {
  _getModelData,
  _setModelData,
  Bold,
  ClassicEditor,
  Code,
  CodeBlock,
  Essentials,
  Heading,
  Italic,
  Link,
  List,
  Markdown,
  Paragraph,
  Plugin,
  type ModelElement,
} from "ckeditor5";
import { Frontmatter } from "@witoso/ckeditor5-frontmatter";

import { DocsLink, DocsMarkdown } from "../src/index.js";
import DocsMarkdownDataProcessor from "../src/docsmarkdowndataprocessor.js";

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
      toolbar: ["link"],
      licenseKey: "GPL",
    });
  }

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  describe("plugin", () => {
    beforeEach(() => createEditor());

    it("loads the docs processor and native Link feature", () => {
      expect(DocsLink.pluginName).toBe("DocsLink");
      expect(editor.plugins.get("DocsMarkdown")).toBeInstanceOf(DocsMarkdown);
      expect(editor.plugins.get("Link")).toBeInstanceOf(Link);
      expect(editor.data.processor).toBeInstanceOf(DocsMarkdownDataProcessor);
    });

    it("uses only the native link UI", () => {
      expect(editor.ui.componentFactory.has("link")).toBe(true);
      expect(editor.ui.componentFactory.has("docsLink")).toBe(false);
      expect(editor.commands.get("link")).toBeDefined();
      expect(editor.commands.get("docsLink")).toBeUndefined();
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
        "directives in fenced code stay literal",
        "```javascript\n// {@link features/x}\n```",
      ],
    ])("round-trips %s byte-equal", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);

      editor.setData(editor.getData());

      expect(editor.getData()).toBe(content);
    });

    it.each([
      ["external URL", "See [CKEditor](https://ckeditor.com/)."],
      ["email URL", "Email [support](mailto:support@example.com)."],
      ["fragment", "Jump to [setup](#setup)."],
      ["root-relative", "Open [asset](/assets/file.zip)."],
      ["dot-relative", "Open [next](./next.md)."],
      ["parent-relative", "Open [parent](../index.md)."],
    ])("keeps a regular Markdown %s", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);
    });

    it("normalizes a bare docs path in a Markdown link to the docs directive", () => {
      editor.setData("See [link](features/link).");

      expect(editor.getData()).toBe("See {@link features/link link}.");
    });

    it("round-trips a link inside a list item", () => {
      editor.setData("- item {@link features/x label}");

      expect(editor.getData()).toContain("item {@link features/x label}");
    });

    it("collapses an explicit label equal to the target to the short form", () => {
      editor.setData("{@link features/x features/x}");

      expect(editor.getData()).toBe("{@link features/x}");
    });

    it("upcasts the directive to the native linkHref text attribute", () => {
      editor.setData("See {@link features/x} now.");

      expect(_getModelData(editor.model, { withoutSelection: true })).toBe(
        '<paragraph>See <$text linkHref="features/x">features/x</$text> now.</paragraph>',
      );
    });

    it("renders through the native link editing conversion", () => {
      editor.setData("See {@link features/x} now.");

      const paragraph = editor.editing.view.document
        .getRoot()!
        .getChild(0) as unknown as {
        getChildren(): Iterable<{
          is(type: string, name?: string): boolean;
          getAttribute(name: string): unknown;
        }>;
      };
      const anchor = [...paragraph.getChildren()].find((child) =>
        child.is("element", "a"),
      );

      expect(anchor?.getAttribute("href")).toBe("features/x");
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

    it("round-trips frontmatter plus docs links", async () => {
      await createEditor([Frontmatter]);

      const content =
        "---\ntitle: Guide\n---\n\nSee {@link features/x Custom label}.";

      editor.setData(content);

      expect(editor.getData()).toBe(content);
    });
  });

  describe("native commands", () => {
    beforeEach(() => createEditor());

    it("inserts a docs target at a collapsed selection", () => {
      _setModelData(editor.model, "<paragraph>Before []</paragraph>");

      editor.execute("link", "features/x");

      expect(editor.getData()).toBe("Before {@link features/x}");
    });

    it("applies a docs target to a non-collapsed selection", () => {
      _setModelData(editor.model, "<paragraph>Some [label] here.</paragraph>");

      editor.execute("link", "features/y");

      expect(editor.getData()).toBe("Some {@link features/y label} here.");
    });

    it("updates an existing docs link", () => {
      editor.setData("See {@link features/x Custom label}.");
      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      editor.execute("link", "features/z");

      expect(editor.getData()).toBe("See {@link features/z Custom label}.");
    });

    it("exposes the docs target through the native command", () => {
      editor.setData("See {@link features/x label}.");
      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      expect(editor.commands.get("link")!.value).toBe("features/x");
    });

    it("unlinks through the native command and keeps the label", () => {
      editor.setData("See {@link features/x label}.");
      const paragraph = editor.model.document.getRoot()!.getChild(0);

      editor.model.change((writer) => {
        writer.setSelection(
          writer.createPositionAt(paragraph as ModelElement, 6),
        );
      });

      editor.execute("unlink");

      expect(editor.getData()).toBe("See label.");
    });

    it("creates regular Markdown links for external targets", () => {
      _setModelData(editor.model, "<paragraph>Visit [CKEditor]</paragraph>");

      editor.execute("link", "https://ckeditor.com/");

      expect(editor.getData()).toBe("Visit [CKEditor](https://ckeditor.com/)");
    });
  });
});
