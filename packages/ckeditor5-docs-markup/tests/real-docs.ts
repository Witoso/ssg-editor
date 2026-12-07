import {
  Bold,
  ClassicEditor,
  Code,
  Essentials,
  Heading,
  ImageBlock,
  Link,
  Markdown,
  Paragraph,
} from "ckeditor5";
import { Frontmatter } from "@witoso/ckeditor5-frontmatter";

import {
  DocsImage,
  DocsInfoBox,
  DocsLink,
  DocsRawBlock,
} from "../src/index.js";
import editorTypesFixture from "./fixtures/ckeditor5-editor-types.md?raw";

// Excerpt from ckeditor/ckeditor5@cb8a815f3ff32998323f530f9b6f8d4fd10448b8,
// docs/getting-started/setup/editor-types.md (GPL-2.0-or-later).
describe("real CKEditor 5 documentation", () => {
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
        Code,
        ImageBlock,
        Link,
        Markdown,
        Frontmatter,
        DocsLink,
        DocsImage,
        DocsInfoBox,
        DocsRawBlock,
      ],
      docsMarkdown: { assetBaseUrl: "/__assets/" },
      heading: {
        options: [
          {
            model: "paragraph",
            title: "Paragraph",
            class: "ck-heading_paragraph",
          },
          {
            model: "heading1",
            view: "h1",
            title: "Heading 1",
            class: "ck-heading_heading1",
          },
          {
            model: "heading2",
            view: "h2",
            title: "Heading 2",
            class: "ck-heading_heading2",
          },
        ],
      },
      licenseKey: "GPL",
    });
  });

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  it("preserves docs constructs in a pinned upstream editor-types excerpt", () => {
    const content = editorTypesFixture.trimEnd();

    editor.setData(content);
    const normalized = editor.getData();

    expect(normalized).toContain("# Editor types");
    expect(normalized).toContain(
      "{@link getting-started/integrations-cdn/quick-start Quick start}",
    );
    expect(normalized).toContain("<info-box>\n");
    expect(normalized).toContain(
      "{@img assets/img/editor-type-classic.png 800 Classic editor type.}",
    );
    expect(normalized).toContain(
      "<snippet-footer>\n\tSee an {@link examples/builds/classic-editor example of the classic editor} in action.\n</snippet-footer>",
    );
    expect(normalized).toContain("<code-switcher>\n```js");

    editor.setData(normalized);

    expect(editor.getData()).toBe(normalized);
  });
});
