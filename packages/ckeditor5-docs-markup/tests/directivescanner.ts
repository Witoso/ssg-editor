import {
  preprocessMarkdown,
  type ScannerHandlers,
} from "../src/directivescanner.js";

function linkStub(body: string): string {
  return `<x-link body="${body}"></x-link>`;
}

const handlers: ScannerHandlers = {
  inlineDirectives: new Map([["link", linkStub]]),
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
      expect(preprocessMarkdown("{@snippet features/x}", handlers)).toBe(
        "{@snippet features/x}",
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
