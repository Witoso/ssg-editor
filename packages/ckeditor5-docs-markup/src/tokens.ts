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
   */
  public expand(markdown: string): string {
    let result = markdown;

    for (const container of this._containers) {
      result = expandContainer(result, container);
      this._replacements.delete(container.openToken);
      this._replacements.delete(container.closeToken);
    }

    for (const [token, replacement] of this._replacements) {
      result = result.replaceAll(token, replacement);
    }

    return result;
  }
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

  let bodyStart = openIndex + container.openToken.length;
  let bodyEnd = closeIndex;

  if (markdown.slice(bodyStart, bodyStart + 2) === "\n\n") {
    bodyStart += 2;
  } else if (markdown[bodyStart] === "\n") {
    bodyStart += 1;
  }

  if (markdown.slice(bodyEnd - 2, bodyEnd) === "\n\n") {
    bodyEnd -= 2;
  } else if (markdown[bodyEnd - 1] === "\n") {
    bodyEnd -= 1;
  }

  const body = markdown
    .slice(bodyStart, bodyEnd)
    .split("\n")
    .map((line) => (line ? `\t${line}` : line))
    .join("\n");
  const replacement = `${container.open}\n${body}\n${container.close}`;

  return (
    markdown.slice(0, openIndex) +
    replacement +
    markdown.slice(closeIndex + container.closeToken.length)
  );
}

function randomSegment(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}
