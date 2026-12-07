import {
  _getModelData,
  Bold,
  ClassicEditor,
  Essentials,
  Heading,
  Markdown,
  Paragraph,
  type ModelElement,
} from "ckeditor5";

import { DocsInfoBox, DocsLink } from "../src/index.js";

describe("DocsInfoBox", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  beforeEach(async () => {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [
        Paragraph,
        Heading,
        Essentials,
        Bold,
        Markdown,
        DocsLink,
        DocsInfoBox,
      ],
      toolbar: ["docsInfoBox"],
      licenseKey: "GPL",
    });
  });

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  it("should be named", () => {
    expect(DocsInfoBox.pluginName).toBe("DocsInfoBox");
  });

  it.each([
    ["bare", "<info-box>\n\tContent.\n</info-box>"],
    ["typed", "<info-box warning>\n\tSome **bold** text.\n</info-box>"],
    [
      "multiple blocks",
      "<info-box info>\n\tFirst.\n\n\tSecond with {@link features/x a link}.\n</info-box>",
    ],
    [
      "nested",
      "<info-box>\n\tOuter.\n\n\t<info-box warning>\n\t\tInner.\n\t</info-box>\n</info-box>",
    ],
  ])("round-trips a %s info box", (_name, content) => {
    editor.setData(content);

    expect(editor.getData()).toBe(content);
  });

  it("upcasts the type and editable contents", () => {
    editor.setData("<info-box warning>\n\tContent.\n</info-box>");

    expect(_getModelData(editor.model, { withoutSelection: true })).toBe(
      '<docsInfoBox docsInfoBoxType="warning"><paragraph>Content.</paragraph></docsInfoBox>',
    );
    expect(document.querySelector(".ck-docs-info-box")).not.toBeNull();
  });

  it("inserts a box and updates its type", () => {
    editor.execute("docsInfoBox", "warning");

    const infoBox = editor.model.document
      .getRoot()!
      .getChild(0) as ModelElement;
    const paragraph = infoBox.getChild(0) as ModelElement;

    expect(infoBox.name).toBe("docsInfoBox");
    expect(infoBox.getAttribute("docsInfoBoxType")).toBe("warning");

    editor.model.change((writer) => {
      writer.insertText("Content.", paragraph, 0);
      writer.setSelection(paragraph, 0);
    });
    editor.execute("docsInfoBox", "error");

    expect(editor.getData()).toBe("<info-box error>\n\tContent.\n</info-box>");
  });

  it("registers the type dropdown", () => {
    expect(editor.ui.componentFactory.has("docsInfoBox")).toBe(true);
  });
});
