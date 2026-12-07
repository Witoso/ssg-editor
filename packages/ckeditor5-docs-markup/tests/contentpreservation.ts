import {
  Bold,
  ClassicEditor,
  Code,
  CodeBlock,
  Essentials,
  Heading,
  ImageBlock,
  ImageInline,
  Link,
  LinkImage,
  List,
  Markdown,
  Paragraph,
  Table,
} from "ckeditor5";

import {
  DocsImage,
  DocsInfoBox,
  DocsLink,
  DocsRawBlock,
  DocsSnippet,
} from "../src/index.js";

// Constructs from the real CKEditor 5 docs that the plain Markdown processor
// drops. Each must come back from a save with nothing lost, and a second
// save must not change it again.
describe("content preservation", () => {
  let domElement: HTMLElement, editor: ClassicEditor;

  beforeEach(async () => {
    domElement = document.createElement("div");
    document.body.appendChild(domElement);

    editor = await ClassicEditor.create(domElement, {
      plugins: [
        Paragraph,
        Essentials,
        Heading,
        Bold,
        Code,
        CodeBlock,
        ImageBlock,
        ImageInline,
        Link,
        LinkImage,
        List,
        Table,
        Markdown,
        DocsLink,
        DocsSnippet,
        DocsImage,
        DocsInfoBox,
        DocsRawBlock,
      ],
      link: { defaultProtocol: undefined },
      licenseKey: "GPL",
    });
  });

  afterEach(() => {
    domElement.remove();
    return editor?.destroy();
  });

  function save(markdown: string): string {
    editor.setData(markdown);
    const saved = editor.getData();

    editor.setData(saved);
    expect(editor.getData(), "a second save changes nothing").toBe(saved);

    return saved;
  }

  describe("HTML blocks", () => {
    it.each([
      [
        "an iframe in a paragraph",
        '<p>\n\t<iframe\n\t\tsrc="https://www.youtube-nocookie.com/embed/x"\n\t\tallowfullscreen\n\t></iframe>\n</p>',
      ],
      [
        "details with Markdown inside",
        "<details>\n<summary>More</summary>\n\nHidden **text** and {@link a/b c}.\n\n</details>",
      ],
      [
        "a demo container",
        '<div class="demo" role="group">\n\t<span id="label">CRM updates:</span>\n\t<ck:checkbox name="x" value="reset" label="CSS reset" />\n</div>',
      ],
      [
        "an HTML table",
        '<table>\n\t<tr>\n\t\t<td colspan="2">Cell <a href="https://x">link</a></td>\n\t</tr>\n</table>',
      ],
      ["a self-closing component", '<ck:code-block id="x" language="html" />'],
      [
        "nested components",
        '<ck:tabs>\n\t<ck:tab label="A">\n\t\tHello\n\t</ck:tab>\n</ck:tabs>',
      ],
      [
        "a component whose opening tag spans lines",
        '<ck:code-tab\n\tid="raw"\n\tlanguage="html"\n/>',
      ],
      ["an HTML comment", "<!-- TODO: hidden note -->"],
      ["a multi-line HTML comment", "<!--\nSource: a board\n-->"],
    ])("keeps %s verbatim", (_name, block) => {
      expect(save(`Before.\n\n${block}\n\nAfter.`)).toBe(
        `Before.\n\n${block}\n\nAfter.`,
      );
    });

    it("runs an unclosed element to the next blank line", () => {
      expect(save('<div class="open">\nText\n\nAfter.')).toBe(
        '<div class="open">\nText\n\nAfter.',
      );
    });

    it("does not turn a lone inline tag inside a paragraph into a block", () => {
      expect(save("First line\n<br>\nsecond line")).toContain("<br>");
      expect(editor.getData()).not.toContain("\n\n<br>");
    });

    it("leaves HTML inside fenced code to the code block", () => {
      const fence = "```html\n<div>\n\t<p>Code</p>\n</div>\n```";

      expect(save(fence)).toBe(fence);
    });
  });

  describe("inline HTML", () => {
    it.each([
      ["keyboard keys", "Press <kbd>Ctrl</kbd>+<kbd>Z</kbd> to undo."],
      [
        "an abbreviation",
        'Use <abbr title="Search Engine Optimization">SEO</abbr>.',
      ],
      ["a line break in a sentence", "One<br>two."],
      ["an inline comment", "Text <!-- note --> more."],
      ["a lone tag", "The <ckeditor> component."],
    ])("keeps %s", (_name, line) => {
      expect(save(line)).toBe(line);
    });

    it("keeps inline HTML used as a link label", () => {
      const line = '[<abbr title="x">SEO</abbr>](https://example.com/seo).';

      expect(save(line)).toBe(line);
    });

    it("keeps a raw source that follows bold text", () => {
      expect(save("**Loading.**<br> First.")).toBe("**Loading.**<br> First.");
    });

    it("leaves bare formatting tags editable", () => {
      save("Some <strong>bold</strong> text.");

      expect(editor.getData()).toBe("Some **bold** text.");
    });

    it("ignores tags inside inline code", () => {
      expect(save("Use `<kbd>` for keys.")).toBe("Use `<kbd>` for keys.");
    });
  });

  describe("list items", () => {
    it("keeps an info box nested in a list item", () => {
      const saved = save(
        "* Item:\n\n\t<info-box warning>\n\t\t**Bold** and `code` here.\n\t</info-box>\n\n* Next",
      );

      expect(saved).toBe(
        "* Item:\n\n  <info-box warning>\n  \t**Bold** and `code` here.\n  </info-box>\n\n* Next",
      );
    });

    it("keeps a fenced code block nested in a list item as code", () => {
      const saved = save(
        '1. Step:\n\n\t```html\n\t<link rel="stylesheet" href="x" />\n\t```\n\n2. Next.',
      );

      expect(saved).toBe(
        '1. Step:\n\n   ```html\n   <link rel="stylesheet" href="x" />\n   ```\n\n2. Next.',
      );
    });

    it("keeps an HTML block nested in a list item", () => {
      const saved = save(
        "* Item:\n\n\t<details>\n\t<summary>More</summary>\n\t</details>",
      );

      expect(saved).toBe(
        "* Item:\n\n  <details>\n  <summary>More</summary>\n  </details>",
      );
    });
  });

  describe("links", () => {
    it.each([
      ["a bold link", "* **{@link module:a/b~C#d `config.x`}** text."],
      ["a bold link with a plain target", "**{@link features/x}** text."],
      [
        "bold over a link and text",
        "* **{@link features/x MCP servers}:** connect.",
      ],
    ])("keeps the formatting of %s outside the directive", (_name, line) => {
      expect(save(line)).toBe(line);
    });
  });

  it("reads info box content indented with spaces", () => {
    expect(save("<info-box>\n    Indented **text**.\n</info-box>")).toBe(
      "<info-box>\n\tIndented **text**.\n</info-box>",
    );
  });

  it("keeps a linked image", () => {
    const line =
      "[![npm version](https://badge.fury.io/js/x.svg)](https://www.npmjs.com/package/x)";

    expect(save(line)).toBe(line);
  });
});
