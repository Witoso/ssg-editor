/**
 * Maps docs constructs to opaque alphanumeric tokens for the view→markdown
 * trip. Tokens pass through remark-stringify untouched (letters and digits
 * are never escaped or reformatted), while literal directive text would be
 * corrupted — see `tests/assumptions.ts`.
 */
export class TokenMap {
  private readonly _replacements = new Map<string, string>();
  private readonly _containers: Array<{
    openToken: string;
    closeToken: string;
    open: string;
    close: string;
  }> = [];
  private readonly _prefix: string;
  private _counter = 0;

  public constructor() {
    this._prefix = `DOCSMDTOKEN${randomSegment()}`;
  }

  /**
   * Stores the replacement text and returns a unique token standing in
   * for it.
   */
  public next(replacement: string): string {
    const token = `${this._prefix}N${this._counter}X`;

    this._counter += 1;
    this._replacements.set(token, replacement);

    return token;
  }

  /**
   * Issues a token pair whose enclosed Markdown will be tab-indented when
   * expanded. Container pairs are expanded before ordinary tokens, in the
   * order they were registered, so nested containers format inside-out.
   */
  public nextContainer(
    open: string,
    close: string,
  ): { openToken: string; closeToken: string } {
    const openToken = this.next(open);
    const closeToken = this.next(close);

    this._containers.push({ openToken, closeToken, open, close });

    return { openToken, closeToken };
  }

  /**
   * Replaces every token occurrence in the markdown with its stored text.
   * A multi-line replacement standing at the start of a block (for example
   * a raw block inside a list item) gets its continuation lines indented
   * like the block, so it stays inside that list item or quote.
   */
  public expand(markdown: string): string {
    // remark-stringify encodes a letter that would otherwise join a
    // preceding emphasis run (`**a**D…` → `**a**&#x44;…`). Undo that for the
    // first letter of a token.
    let result = markdown.replace(
      new RegExp(`&#(?:x44|68);(?=${this._prefix.slice(1)})`, "gi"),
      "D",
    );

    for (const container of this._containers) {
      result = expandContainer(result, container);
      this._replacements.delete(container.openToken);
      this._replacements.delete(container.closeToken);
    }

    for (const [token, replacement] of this._replacements) {
      result = replaceToken(result, token, replacement);
    }

    return result;
  }
}

function replaceToken(
  markdown: string,
  token: string,
  replacement: string,
): string {
  if (!replacement.includes("\n")) {
    return markdown.replaceAll(token, replacement);
  }

  let result = "";
  let cursor = 0;

  for (
    let index = markdown.indexOf(token);
    index !== -1;
    index = markdown.indexOf(token, cursor)
  ) {
    const indent = continuationIndent(markdown, index);

    result +=
      markdown.slice(cursor, index) +
      (indent ? indentContinuation(replacement, indent) : replacement);
    cursor = index + token.length;
  }

  return result + markdown.slice(cursor);
}

/**
 * The prefix continuation lines need so they belong to the same block as
 * the text at `index`: list markers become spaces, quote markers stay.
 * Empty when the position is not at the start of a nested block.
 */
function continuationIndent(markdown: string, index: number): string {
  const lineStart = markdown.lastIndexOf("\n", index - 1) + 1;
  const prefix = markdown.slice(lineStart, index);

  if (
    !/^(?:[ \t]*(?:>|[*+-](?=[ \t])|\d+[.)](?=[ \t]))?[ \t]*)*$/.test(prefix)
  ) {
    return "";
  }

  return prefix
    .replace(/[*+-](?=[ \t])/g, " ")
    .replace(/\d+[.)](?=[ \t])/g, (marker) => " ".repeat(marker.length));
}

function indentContinuation(text: string, indent: string): string {
  return text
    .split("\n")
    .map((line, index) => (index === 0 || !line ? line : indent + line))
    .join("\n");
}

function expandContainer(
  markdown: string,
  container: {
    openToken: string;
    closeToken: string;
    open: string;
    close: string;
  },
): string {
  const openIndex = markdown.indexOf(container.openToken);
  const closeIndex = markdown.indexOf(
    container.closeToken,
    openIndex + container.openToken.length,
  );

  if (openIndex === -1 || closeIndex === -1) {
    return markdown;
  }

  // The tokens sit in their own paragraphs, so each one fills its line,
  // after the indentation of the block that holds the container.
  const indent = continuationIndent(markdown, openIndex);
  const bodyStart = openIndex + container.openToken.length;
  const closeLineStart = markdown.lastIndexOf("\n", closeIndex - 1) + 1;
  const lines = markdown
    .slice(bodyStart, Math.max(bodyStart, closeLineStart))
    .split("\n")
    .map((line) =>
      line.startsWith(indent) ? line.slice(indent.length) : line,
    );

  while (lines.length && lines[0].trim() === "") {
    lines.shift();
  }

  while (lines.length && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }

  const body = lines
    .map((line) => (line ? `${indent}\t${line}` : line))
    .join("\n");
  const replacement = `${container.open}\n${body}\n${indent}${container.close}`;

  return (
    markdown.slice(0, openIndex) +
    replacement +
    markdown.slice(closeIndex + container.closeToken.length)
  );
}

function randomSegment(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}
