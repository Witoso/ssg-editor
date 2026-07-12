/**
 * Maps docs constructs to opaque alphanumeric tokens for the view→markdown
 * trip. Tokens pass through remark-stringify untouched (letters and digits
 * are never escaped or reformatted), while literal directive text would be
 * corrupted — see `tests/assumptions.ts`.
 */
export class TokenMap {
  private readonly _replacements = new Map<string, string>();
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
   * Replaces every token occurrence in the markdown with its stored text.
   */
  public expand(markdown: string): string {
    let result = markdown;

    for (const [token, replacement] of this._replacements) {
      result = result.replaceAll(token, replacement);
    }

    return result;
  }
}

function randomSegment(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}
