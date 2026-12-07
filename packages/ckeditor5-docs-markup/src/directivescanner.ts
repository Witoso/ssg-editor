/**
 * Pure string functions that rewrite CKEditor 5 docs directives (`{@name …}`)
 * in markdown source into HTML placeholders, before the markdown reaches the
 * GFM data processor. The scanner is deliberately line-based: it only needs
 * to know enough block structure to stay out of code (fenced, indented,
 * inline spans) and YAML frontmatter.
 */

export type InlineDirectiveHandler = (body: string) => string | null;

export type BlockDirectiveHandler = (body: string) => string | null;

export type ScannerHandlers = {
  inlineDirectives?: ReadonlyMap<string, InlineDirectiveHandler>;
  blockDirectives?: ReadonlyMap<string, BlockDirectiveHandler>;
  containers?: ReadonlySet<string>;
  rawBlocks?: ReadonlySet<string>;
  preserveUnknownDirectives?: boolean;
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

    const rawBlockReplacement = blank
      ? null
      : processRawBlock(lines, index, handlers);

    if (rawBlockReplacement) {
      output.push(rawBlockReplacement.markdown);
      index = rawBlockReplacement.endIndex;
      previousBlank = false;
      continue;
    }

    const containerReplacement = blank
      ? null
      : processContainer(lines, index, handlers);

    if (containerReplacement) {
      output.push(containerReplacement.markdown);
      index = containerReplacement.endIndex;
      previousBlank = false;
      continue;
    }

    const blockReplacement = blank
      ? null
      : processBlockDirective(line, handlers);

    if (blockReplacement !== null) {
      output.push(blockReplacement);
      previousBlank = false;
      continue;
    }

    output.push(blank ? line : processInlineDirectives(line, handlers));
    previousBlank = blank;
  }

  return output.join("\n");
}

function processRawBlock(
  lines: string[],
  startIndex: number,
  handlers: ScannerHandlers,
): ContainerReplacement | null {
  const singleLine = lines[startIndex].match(
    /^<([a-z][a-z0-9:-]*)(?:\s[^>]*)?>.*<\/\1>\s*$/i,
  );
  const opener = lines[startIndex].match(
    /^<([a-z][a-z0-9:-]*)(?:\s[^>]*)?>\s*$/i,
  );
  const name = singleLine?.[1] ?? opener?.[1];

  if (!name || !handlers.rawBlocks?.has(name)) {
    return null;
  }

  if (singleLine) {
    return {
      markdown: rawBlockPlaceholder(lines[startIndex]),
      endIndex: startIndex,
    };
  }

  let depth = 1;
  let fence: Fence | null = null;
  const escapedName = escapeRegExp(name);

  for (let index = startIndex + 1; index < lines.length; index++) {
    const line = lines[index];

    if (fence) {
      if (closesFence(line, fence)) {
        fence = null;
      }

      continue;
    }

    const openedFence = opensFence(line);

    if (openedFence) {
      fence = openedFence;
      continue;
    }

    if (new RegExp(`^<${escapedName}(?:\\s[^>]*)?>\\s*$`, "i").test(line)) {
      depth += 1;
    } else if (new RegExp(`^</${escapedName}>\\s*$`, "i").test(line)) {
      depth -= 1;
    }

    if (depth === 0) {
      return {
        markdown: rawBlockPlaceholder(
          lines.slice(startIndex, index + 1).join("\n"),
        ),
        endIndex: index,
      };
    }
  }

  return null;
}

function rawBlockPlaceholder(source: string): string {
  return `<docs-raw data-source="${escapeHtmlAttribute(source).replace(/\n/g, "&#10;")}">\n</docs-raw>`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type ContainerReplacement = {
  markdown: string;
  endIndex: number;
};

/**
 * Rewrites a registered docs container into raw HTML that the Markdown data
 * processor can stitch around parsed Markdown children.
 */
function processContainer(
  lines: string[],
  startIndex: number,
  handlers: ScannerHandlers,
): ContainerReplacement | null {
  const containers = handlers.containers;
  const opener = parseContainerOpen(lines[startIndex]);

  if (!containers?.has(opener?.name ?? "")) {
    return null;
  }

  const endIndex = findContainerEnd(lines, startIndex, opener!.name);

  if (endIndex === -1) {
    return null;
  }

  const body = lines
    .slice(startIndex + 1, endIndex)
    .map((line) => (line.startsWith("\t") ? line.slice(1) : line))
    .join("\n");
  const processedBody = preprocessMarkdown(body, handlers);
  const typeAttribute = opener!.type
    ? ` data-type="${escapeHtmlAttribute(opener!.type)}"`
    : "";
  const leadingBoundary =
    startIndex > 0 && lines[startIndex - 1].trim() !== "" ? "\n" : "";
  const trailingBoundary =
    endIndex < lines.length - 1 && lines[endIndex + 1].trim() !== ""
      ? "\n"
      : "";

  return {
    markdown: `${leadingBoundary}<${opener!.name}${typeAttribute}>\n\n${processedBody}\n\n</${opener!.name}>${trailingBoundary}`,
    endIndex,
  };
}

type ContainerOpen = {
  name: string;
  type: string | null;
};

function parseContainerOpen(line: string): ContainerOpen | null {
  const match = line.match(
    /^<([a-z][a-z0-9-]*)(?:\s+(?:type="([a-z][a-z0-9-]*)"|([a-z][a-z0-9-]*)))?>\s*$/i,
  );

  if (!match) {
    return null;
  }

  return { name: match[1], type: match[2] ?? match[3] ?? null };
}

function findContainerEnd(
  lines: string[],
  startIndex: number,
  containerName: string,
): number {
  let depth = 1;
  let fence: Fence | null = null;

  for (let index = startIndex + 1; index < lines.length; index++) {
    const line = lines[index].replace(/^\t/, "");

    if (fence) {
      if (closesFence(line, fence)) {
        fence = null;
      }

      continue;
    }

    const openedFence = opensFence(line);

    if (openedFence) {
      fence = openedFence;
      continue;
    }

    if (parseContainerOpen(line)?.name === containerName) {
      depth += 1;
      continue;
    }

    if (new RegExp(`^</${containerName}>\\s*$`, "i").test(line)) {
      depth -= 1;

      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * A line holding nothing but a single `{@name …}` directive with a
 * registered block handler is replaced as a whole.
 */
function processBlockDirective(
  line: string,
  handlers: ScannerHandlers,
): string | null {
  const blockDirectives = handlers.blockDirectives;

  if (!blockDirectives) {
    return null;
  }

  const match = line.match(/^\{@([A-Za-z][A-Za-z0-9-]*)\s+([^}]+)\}\s*$/);

  if (!match) {
    return null;
  }

  const handler = blockDirectives.get(match[1]);

  return handler ? handler(match[2].trim()) : null;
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
    const handler = inlineDirectives?.get(name);

    if (!handler && !handlers.preserveUnknownDirectives) {
      continue;
    }

    const terminator = findTerminator(line, start + match[0].length, spans);

    if (terminator === -1) {
      continue;
    }

    const source = line.slice(start, terminator + 1);
    const body = line.slice(start + match[0].length, terminator).trim();
    const replacement =
      handler?.(body) ??
      (handlers.preserveUnknownDirectives
        ? `<span data-docs-inline-raw="${escapeHtmlAttribute(source)}">${escapeHtmlText(source)}</span>`
        : null);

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

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
