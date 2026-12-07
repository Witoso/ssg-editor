/**
 * Pins the `@ckeditor/ckeditor5-markdown-gfm` behavior the docs-markup
 * round-trip design depends on. If a ckeditor5 upgrade changes any of this,
 * these tests fail loudly before any feature test gets confusing.
 */
import { MarkdownGfmHtmlToMd, MarkdownGfmMdToHtml } from "ckeditor5";

function mdToHtml(markdown: string): Document {
  const html = new MarkdownGfmMdToHtml().parse(markdown);

  return new DOMParser().parseFromString(html, "text/html");
}

function htmlToMd(html: string): string {
  return new MarkdownGfmHtmlToMd().parse(html);
}

describe("md→html: rehypeDomRaw stitches raw inline HTML", () => {
  it("materializes an inline anchor whose label markdown is parsed", () => {
    const dom = mdToHtml(
      'See <a data-docs-link="module:core/editor~Editor#create">**bold** `ClassicEditor.create()`</a> now.',
    );
    const anchor = dom.querySelector("a[data-docs-link]");

    expect(anchor).not.toBeNull();
    expect(anchor!.getAttribute("data-docs-link")).toBe(
      "module:core/editor~Editor#create",
    );
    expect(anchor!.querySelector("strong")?.textContent).toBe("bold");
    expect(anchor!.querySelector("code")?.textContent).toBe(
      "ClassicEditor.create()",
    );
  });

  it("materializes anchors inside heading and list contexts", () => {
    const dom = mdToHtml(
      '## Heading <a data-docs-link="t">x</a>\n\n- item <a data-docs-link="u">y</a>',
    );

    expect(dom.querySelector('h2 a[data-docs-link="t"]')).not.toBeNull();
    expect(dom.querySelector('li a[data-docs-link="u"]')).not.toBeNull();
  });
});

describe("md→html: own-line custom block elements", () => {
  it("wraps a single-line unknown element in a paragraph (the trap)", () => {
    // A line holding both the open and close tag is not a CommonMark type-7
    // HTML block, so remark treats it as inline HTML inside a paragraph. The
    // pre-pass must therefore emit open/close tags on separate lines.
    const dom = mdToHtml('<docs-snippet data-path="p"></docs-snippet>');

    expect(dom.querySelector("p > docs-snippet")).not.toBeNull();
  });

  it("materializes a two-line custom element as a root-level block", () => {
    const dom = mdToHtml(
      'before\n\n<docs-snippet data-path="features/placeholder">\n</docs-snippet>\n\nafter',
    );
    const snippet = dom.querySelector("docs-snippet");

    expect(snippet).not.toBeNull();
    expect(snippet!.parentElement?.tagName).toBe("BODY");
    expect(snippet!.getAttribute("data-path")).toBe("features/placeholder");
    expect(dom.querySelectorAll("p")).toHaveLength(2);
  });

  it("decodes &#10; entities in attributes back to newlines", () => {
    const dom = mdToHtml('<docs-raw data-source="a&#10;**b**">\n</docs-raw>');

    expect(dom.querySelector("docs-raw")?.getAttribute("data-source")).toBe(
      "a\n**b**",
    );
  });
});

describe("md→html: blank-line-separated open/close tags stitch into one element", () => {
  it("parses the body markdown into element children", () => {
    const markdown = [
      '<info-box data-type="warning">',
      "",
      "content with **bold** and a [link](https://example.test/).",
      "",
      "- one",
      "- two",
      "",
      "</info-box>",
    ].join("\n");
    const box = mdToHtml(markdown).querySelector(
      'info-box[data-type="warning"]',
    );

    expect(box).not.toBeNull();
    expect(box!.querySelector("p strong")?.textContent).toBe("bold");
    expect(box!.querySelectorAll("li")).toHaveLength(2);
  });
});

describe("html→md: opaque alphanumeric tokens survive stringification", () => {
  const TOKEN = "DOCSMDTOKEN0A1B2C3D4";

  it.each([
    ["a paragraph", `<p>before ${TOKEN} after</p>`],
    ["a heading", `<h2>${TOKEN}</h2>`],
    ["strong text", `<p><strong>${TOKEN}</strong></p>`],
    ["a list item", `<ul><li>${TOKEN}</li></ul>`],
  ])("in %s", (_context, html) => {
    expect(htmlToMd(html)).toContain(TOKEN);
  });
});

describe("html→md: literal text gets escaped (why the tokens exist)", () => {
  it("escapes < anywhere in text", () => {
    expect(htmlToMd("<p>5 &lt; 6</p>")).toContain("\\<");
  });

  it("escapes ~ in phrasing", () => {
    expect(htmlToMd("<p>a ~ b</p>")).toContain("\\~");
  });

  it("escapes _ in text", () => {
    expect(htmlToMd("<p>docs_mode_flag</p>")).toContain("\\_");
  });

  it("does not escape braces, @, or / (directive round-trip relies on it)", () => {
    expect(htmlToMd("<p>{@link features/x}</p>")).toBe("{@link features/x}");
  });
});
