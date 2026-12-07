import {
  preprocessMarkdown,
  type ScannerHandlers,
} from "../src/directivescanner.js";

function linkStub(body: string): string {
  return `<x-link body="${body}"></x-link>`;
}

function snippetStub(body: string): string {
  return `<x-snippet body="${body}">\n</x-snippet>`;
}

const handlers: ScannerHandlers = {
  inlineDirectives: new Map([["link", linkStub]]),
  blockDirectives: new Map([["snippet", snippetStub]]),
  containers: new Set(["info-box"]),
};

describe("preprocessMarkdown", () => {
  describe("inline directives", () => {
    it("replaces a registered directive inside paragraph text", () => {
      expect(preprocessMarkdown("See {@link features/x} now.", handlers)).toBe(
        'See <x-link body="features/x"></x-link> now.',
      );
    });

    it("passes the full body (target and label) to the handler", () => {
      expect(
        preprocessMarkdown("{@link features/x Custom label}", handlers),
      ).toBe('<x-link body="features/x Custom label"></x-link>');
    });

    it("replaces multiple directives on one line", () => {
      expect(preprocessMarkdown("{@link a} and {@link b}", handlers)).toBe(
        '<x-link body="a"></x-link> and <x-link body="b"></x-link>',
      );
    });

    it("leaves unregistered directives untouched", () => {
      expect(preprocessMarkdown("{@icon check.svg}", handlers)).toBe(
        "{@icon check.svg}",
      );
    });

    it("leaves an unclosed directive untouched", () => {
      expect(preprocessMarkdown("broken {@link features/x", handlers)).toBe(
        "broken {@link features/x",
      );
    });

    it("leaves the directive untouched when the handler returns null", () => {
      const nullHandlers: ScannerHandlers = {
        inlineDirectives: new Map([["link", () => null]]),
      };

      expect(preprocessMarkdown("{@link features/x}", nullHandlers)).toBe(
        "{@link features/x}",
      );
    });

    it("terminates at the first } outside inline code spans", () => {
      expect(preprocessMarkdown("{@link t `x}y` end} tail", handlers)).toBe(
        '<x-link body="t `x}y` end"></x-link> tail',
      );
    });
  });

  describe("block directives", () => {
    it("replaces an own-line directive with the handler output", () => {
      expect(
        preprocessMarkdown(
          "before\n\n{@snippet features/x}\n\nafter",
          handlers,
        ),
      ).toBe('before\n\n<x-snippet body="features/x">\n</x-snippet>\n\nafter');
    });

    it("tolerates trailing whitespace on the directive line", () => {
      expect(preprocessMarkdown("{@snippet features/x} ", handlers)).toBe(
        '<x-snippet body="features/x">\n</x-snippet>',
      );
    });

    it("leaves a mid-text occurrence alone when only a block handler exists", () => {
      const text = "See {@snippet features/x} inline.";

      expect(preprocessMarkdown(text, handlers)).toBe(text);
    });

    it("leaves own-line block directives inside fenced code untouched", () => {
      const text = "```\n{@snippet features/x}\n```";

      expect(preprocessMarkdown(text, handlers)).toBe(text);
    });

    it("still applies inline handlers to own-line inline directives", () => {
      expect(preprocessMarkdown("{@link features/x}", handlers)).toBe(
        '<x-link body="features/x"></x-link>',
      );
    });
  });

  describe("untouched content", () => {
    it("returns directive-free text byte-identical", () => {
      const text = "# Title\n\nPlain *paragraph* with `code`.\n";

      expect(preprocessMarkdown(text, handlers)).toBe(text);
    });

    it("skips inline code spans", () => {
      expect(
        preprocessMarkdown("Use `{@link features/x}` verbatim.", handlers),
      ).toBe("Use `{@link features/x}` verbatim.");
    });

    it("skips inline code spans with multiple backticks", () => {
      expect(
        preprocessMarkdown("`` `{@link a}` `` and {@link b}", handlers),
      ).toBe('`` `{@link a}` `` and <x-link body="b"></x-link>');
    });

    it("skips fenced code blocks", () => {
      const text = "```js\n{@link features/x}\n```\n\n{@link b}";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '```js\n{@link features/x}\n```\n\n<x-link body="b"></x-link>',
      );
    });

    it("skips tilde-fenced code blocks", () => {
      const text = "~~~\n{@link features/x}\n~~~";

      expect(preprocessMarkdown(text, handlers)).toBe(text);
    });

    it("requires a long-enough closing fence", () => {
      const text = "````\n```\n{@link a}\n````\n\n{@link b}";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '````\n```\n{@link a}\n````\n\n<x-link body="b"></x-link>',
      );
    });

    it("skips indented code blocks", () => {
      const text = "Paragraph.\n\n    {@link features/x}\n\nAfter {@link b}.";

      expect(preprocessMarkdown(text, handlers)).toBe(
        'Paragraph.\n\n    {@link features/x}\n\nAfter <x-link body="b"></x-link>.',
      );
    });

    it("does not treat list continuation text as indented code", () => {
      // An indented line that directly follows paragraph text is lazy
      // continuation, not an indented code block.
      const text = "- item\n    {@link a}";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '- item\n    <x-link body="a"></x-link>',
      );
    });
  });

  describe("containers", () => {
    it("rewrites a typed container with blank-line-separated tags", () => {
      const text = "<info-box warning>\n\tSome **bold** text.\n</info-box>";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '<info-box data-type="warning">\n\nSome **bold** text.\n\n</info-box>',
      );
    });

    it("rewrites a bare container without a type attribute", () => {
      const text = "<info-box>\n\tContent.\n</info-box>";

      expect(preprocessMarkdown(text, handlers)).toBe(
        "<info-box>\n\nContent.\n\n</info-box>",
      );
    });

    it("accepts the quoted type-attribute form", () => {
      const text = '<info-box type="warning">\n\tContent.\n</info-box>';

      expect(preprocessMarkdown(text, handlers)).toBe(
        '<info-box data-type="warning">\n\nContent.\n\n</info-box>',
      );
    });

    it("processes inline directives inside the dedented content", () => {
      const text = "<info-box>\n\tSee {@link features/x}.\n</info-box>";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '<info-box>\n\nSee <x-link body="features/x"></x-link>.\n\n</info-box>',
      );
    });

    it("keeps blank lines between content blocks", () => {
      const text = "<info-box>\n\tFirst.\n\n\tSecond.\n</info-box>";

      expect(preprocessMarkdown(text, handlers)).toBe(
        "<info-box>\n\nFirst.\n\nSecond.\n\n</info-box>",
      );
    });

    it("dedents one tab per nesting level", () => {
      const text = [
        "<info-box>",
        "\tOuter.",
        "\t<info-box warning>",
        "\t\tInner.",
        "\t</info-box>",
        "</info-box>",
      ].join("\n");

      expect(preprocessMarkdown(text, handlers)).toBe(
        [
          "<info-box>",
          "",
          "Outer.",
          "",
          '<info-box data-type="warning">',
          "",
          "Inner.",
          "",
          "</info-box>",
          "",
          "</info-box>",
        ].join("\n"),
      );
    });

    it("leaves an unclosed container tag untouched", () => {
      const text = "<info-box warning>\n\tNo closing tag. {@link a}";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '<info-box warning>\n\tNo closing tag. <x-link body="a"></x-link>',
      );
    });

    it("skips fenced code inside container content", () => {
      const text = [
        "<info-box>",
        "\t```",
        "\t{@link a}",
        "\t```",
        "</info-box>",
      ].join("\n");

      expect(preprocessMarkdown(text, handlers)).toBe(
        ["<info-box>", "", "```", "{@link a}", "```", "", "</info-box>"].join(
          "\n",
        ),
      );
    });

    it("leaves container-looking tags inside fenced code untouched", () => {
      const text = "```\n<info-box>\n</info-box>\n```";

      expect(preprocessMarkdown(text, handlers)).toBe(text);
    });
  });

  describe("YAML frontmatter", () => {
    it("skips a frontmatter block at the document start", () => {
      const text = "---\ntitle: {@link a}\n---\n\n{@link b}";

      expect(preprocessMarkdown(text, handlers)).toBe(
        '---\ntitle: {@link a}\n---\n\n<x-link body="b"></x-link>',
      );
    });

    it("does not treat a mid-document --- pair as frontmatter", () => {
      const text = "Intro.\n\n---\n{@link a}\n---";

      expect(preprocessMarkdown(text, handlers)).toBe(
        'Intro.\n\n---\n<x-link body="a"></x-link>\n---',
      );
    });
  });

  describe("line endings", () => {
    it("normalizes CRLF to LF", () => {
      expect(preprocessMarkdown("a\r\n{@link b}\r\n", handlers)).toBe(
        'a\n<x-link body="b"></x-link>\n',
      );
    });
  });
});
