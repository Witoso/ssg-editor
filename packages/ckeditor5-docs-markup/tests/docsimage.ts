import {
  _getModelData,
  ClassicEditor,
  Essentials,
  ImageBlock,
  ImageTextAlternative,
  Markdown,
  Paragraph,
  type ModelElement,
} from "ckeditor5";

import { DocsImage } from "../src/index.js";

describe("DocsImage", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  async function createEditor(config: Record<string, unknown> = {}) {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [
        Paragraph,
        Essentials,
        Markdown,
        ImageBlock,
        ImageTextAlternative,
        DocsImage,
      ],
      licenseKey: "GPL",
      ...config,
    });
  }

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  describe("with an asset base URL", () => {
    beforeEach(() =>
      createEditor({ docsMarkdown: { assetBaseUrl: "/__assets/" } }),
    );

    it("should be named", () => {
      expect(DocsImage.pluginName).toBe("DocsImage");
    });

    it.each([
      [
        "path, width and alt",
        "{@img assets/img/editor.png 800 Classic editor type.}",
      ],
      [
        "path and alt only",
        "{@img assets/img/editor.png Classic editor type.}",
      ],
      ["path only", "{@img assets/img/editor.png}"],
      [
        "between paragraphs",
        "before\n\n{@img assets/img/editor.png 800 Alt.}\n\nafter",
      ],
    ])("round-trips %s byte-equal", (_name, content) => {
      editor.setData(content);

      expect(editor.getData()).toBe(content);

      editor.setData(editor.getData());

      expect(editor.getData()).toBe(content);
    });

    it("upcasts to an imageBlock with prefixed src and the docs path", () => {
      editor.setData("{@img assets/img/editor.png 800 Classic editor type.}");

      const modelData = _getModelData(editor.model, {
        withoutSelection: true,
      });

      expect(modelData).toContain("<imageBlock");
      expect(modelData).toContain('src="/__assets/assets/img/editor.png"');
      expect(modelData).toContain('docsImgPath="assets/img/editor.png"');
      expect(modelData).toContain('width="800"');
      expect(modelData).toContain('alt="Classic editor type."');
    });

    it("serializes an alt edited through imageTextAlternative", () => {
      editor.setData("{@img assets/img/editor.png 800 Old alt.}");

      editor.model.change((writer) => {
        writer.setSelection(
          editor.model.document.getRoot()!.getChild(0) as ModelElement,
          "on",
        );
      });

      editor.execute("imageTextAlternative", { newValue: "New alt." });

      expect(editor.getData()).toBe(
        "{@img assets/img/editor.png 800 New alt.}",
      );
    });

    it("leaves regular markdown images untouched", () => {
      editor.setData("![alt](/img/regular.png)");

      expect(editor.getData()).toBe("![alt](/img/regular.png)");
    });
  });

  describe("without configuration", () => {
    beforeEach(() => createEditor());

    it("uses the docs path as the src directly", () => {
      editor.setData("{@img assets/img/editor.png}");

      expect(_getModelData(editor.model, { withoutSelection: true })).toContain(
        'src="assets/img/editor.png"',
      );
      expect(editor.getData()).toBe("{@img assets/img/editor.png}");
    });
  });
});
