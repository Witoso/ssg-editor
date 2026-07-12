/**
 * Pure string functions that rewrite CKEditor 5 docs directives (`{@name …}`)
 * in markdown source into HTML placeholders, before the markdown reaches the
 * GFM data processor. The scanner is deliberately line-based: it only needs
 * to know enough block structure to stay out of code (fenced, indented,
 * inline spans) and YAML frontmatter.
 */

export type InlineDirectiveHandler = (body: string) => string | null;

export type ScannerHandlers = {
  inlineDirectives?: ReadonlyMap<string, InlineDirectiveHandler>;
};

type Fence = {
  marker: string;
  length: number;
};

const DIRECTIVE_START = /\{@([A-Za-z][A-Za-z0-9-]*)(?=[\s}])/g;

export function preprocessMarkdown(
  markdown: string,
  handlers: ScannerHandlers,
): string {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];

  let index = 0;

  // A YAML frontmatter block at the document start is copied verbatim.
  if (lines[0] === "---") {
    const closingIndex = lines.indexOf("---", 1);

    if (closingIndex !== -1) {
      output.push(...lines.slice(0, closingIndex + 1));
      index = closingIndex + 1;
    }
  }

  let fence: Fence | null = null;
  let inIndentedCode = false;
  // Both the document start and the line after a frontmatter block can open
  // an indented code block, so the scanner starts in the "after blank" state.
  let previousBlank = true;

  for (; index < lines.length; index++) {
    const line = lines[index];
    const blank = line.trim() === "";

    if (fence) {
      output.push(line);

      if (closesFence(line, fence)) {
        fence = null;
        previousBlank = false;
      }

      continue;
    }

    if (inIndentedCode) {
      if (blank || isIndented(line)) {
        output.push(line);
        previousBlank = blank;
        continue;
      }

      inIndentedCode = false;
    }

    if (previousBlank && !blank && isIndented(line)) {
      inIndentedCode = true;
      output.push(line);
      previousBlank = false;
      continue;
    }

    const openedFence = opensFence(line);

    if (openedFence) {
      fence = openedFence;
      output.push(line);
      previousBlank = false;
      continue;
    }

    output.push(blank ? line : processInlineDirectives(line, handlers));
    previousBlank = blank;
  }

  return output.join("\n");
}

function isIndented(line: string): boolean {
  return /^(?: {4,}|\t)/.test(line);
}

function opensFence(line: string): Fence | null {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})/);

  if (!match) {
    return null;
  }

  return {
    marker: match[1][0],
    length: match[1].length,
  };
}

function closesFence(line: string, fence: Fence): boolean {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);

  return (
    !!match && match[1][0] === fence.marker && match[1].length >= fence.length
  );
}

type Span = {
  start: number;
  end: number;
};

/**
 * Finds inline code spans following the CommonMark pairing rule: a backtick
 * run is closed by the next run of exactly the same length; unmatched runs
 * are literal text.
 */
function findCodeSpans(line: string): Span[] {
  const runs: { start: number; length: number }[] = [];
  const runPattern = /`+/g;

  for (const match of line.matchAll(runPattern)) {
    runs.push({ start: match.index, length: match[0].length });
  }

  const spans: Span[] = [];
  let runIndex = 0;

  while (runIndex < runs.length) {
    const opener = runs[runIndex];
    const closerIndex = runs.findIndex(
      (run, index) => index > runIndex && run.length === opener.length,
    );

    if (closerIndex === -1) {
      runIndex += 1;
      continue;
    }

    const closer = runs[closerIndex];

    spans.push({ start: opener.start, end: closer.start + closer.length });
    runIndex = closerIndex + 1;
  }

  return spans;
}

function insideSpan(spans: Span[], position: number): boolean {
  return spans.some((span) => position >= span.start && position < span.end);
}

function processInlineDirectives(
  line: string,
  handlers: ScannerHandlers,
): string {
  const inlineDirectives = handlers.inlineDirectives;

  if (!inlineDirectives || !line.includes("{@")) {
    return line;
  }

  const spans = findCodeSpans(line);
  let result = "";
  let cursor = 0;

  DIRECTIVE_START.lastIndex = 0;

  for (const match of line.matchAll(DIRECTIVE_START)) {
    const start = match.index;

    if (start < cursor || insideSpan(spans, start)) {
      continue;
    }

    const name = match[1];
    const handler = inlineDirectives.get(name);

    if (!handler) {
      continue;
    }

    const terminator = findTerminator(line, start + match[0].length, spans);

    if (terminator === -1) {
      continue;
    }

    const body = line.slice(start + match[0].length, terminator).trim();
    const replacement = handler(body);

    if (replacement === null) {
      continue;
    }

    result += line.slice(cursor, start) + replacement;
    cursor = terminator + 1;
  }

  return result + line.slice(cursor);
}

function findTerminator(line: string, from: number, spans: Span[]): number {
  for (let index = from; index < line.length; index++) {
    if (line[index] === "}" && !insideSpan(spans, index)) {
      return index;
    }
  }

  return -1;
}
