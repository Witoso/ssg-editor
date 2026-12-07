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
  /**
   * Preserves raw HTML verbatim instead of letting the Markdown processor
   * drop it: HTML blocks become raw blocks, and inline tags the editor has
   * no model for (`<kbd>`, `<abbr>`, `<br>`, …) become raw inline sources.
   */
  preserveHtml?: boolean;
};

type Fence = {
  marker: string;
  length: number;
  // Leading whitespace of a fence nested in a list item, removed before
  // matching the closing fence.
  indent?: string;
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
  // Whether indented lines continue a list item rather than open an
  // indented code block. The docs nest info boxes and HTML in list items.
  let inList = false;
  // Both the document start and the line after a frontmatter block can open
  // an indented code block, so the scanner starts in the "after blank" state.
  let previousBlank = true;

  for (; index < lines.length; index++) {
    const line = lines[index];
    const blank = line.trim() === "";

    if (fence) {
      output.push(line);

      if (closesFence(dedent(line, fence.indent), fence)) {
        fence = null;
        previousBlank = false;
      }

      continue;
    }

    if (!blank && !/^[ \t]/.test(line)) {
      inList = isListItem(line) || (inList && !previousBlank);
    }

    // A fence nested in a list item is indented like the item's content.
    const listIndent = inList ? (line.match(/^[ \t]+/)?.[0] ?? "") : "";
    const nestedFence = listIndent
      ? opensFence(line.slice(listIndent.length))
      : null;

    if (nestedFence) {
      fence = { ...nestedFence, indent: listIndent };
      output.push(line);
      previousBlank = false;
      continue;
    }

    const indentedReplacement =
      !blank && /^[ \t]/.test(line) && (inList || !isIndented(line))
        ? processIndentedBlock(lines, index, handlers)
        : null;

    if (indentedReplacement) {
      output.push(indentedReplacement.markdown);
      index = indentedReplacement.endIndex;
      inIndentedCode = false;
      previousBlank = false;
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

    if (previousBlank && !blank && isIndented(line) && !inList) {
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

    const containerReplacement = blank
      ? null
      : processContainer(lines, index, handlers);

    if (containerReplacement) {
      output.push(containerReplacement.markdown);
      index = containerReplacement.endIndex;
      previousBlank = false;
      continue;
    }

    const rawBlockReplacement = blank
      ? null
      : processRawBlock(lines, index, handlers);

    if (rawBlockReplacement) {
      output.push(
        withBlankBoundaries(
          lines,
          index,
          rawBlockReplacement.endIndex,
          rawBlockReplacement.markdown,
        ),
      );
      index = rawBlockReplacement.endIndex;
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

/**
 * Replaces a registered raw block, or (with `preserveHtml`) any HTML block,
 * with a placeholder that keeps its source verbatim. An element runs to its
 * matching closing tag; one that never closes runs to the next blank line,
 * as a CommonMark HTML block does.
 */
function processRawBlock(
  lines: string[],
  startIndex: number,
  handlers: ScannerHandlers,
): ContainerReplacement | null {
  const line = lines[startIndex];

  if (handlers.preserveHtml && line.startsWith("<!--")) {
    return processHtmlComment(lines, startIndex);
  }

  const name = line.match(TAG_START)?.[1];

  if (!name || handlers.containers?.has(name)) {
    return null;
  }

  const registered = handlers.rawBlocks?.has(name) ?? false;

  const afterBlank = startIndex === 0 || lines[startIndex - 1].trim() === "";

  if (
    !registered &&
    !(handlers.preserveHtml && isHtmlBlockStart(line, name, afterBlank))
  ) {
    return null;
  }

  const endIndex = findElementEnd(lines, startIndex, name);

  if (endIndex === -1) {
    if (registered && !handlers.preserveHtml) {
      return null;
    }

    let blockEnd = startIndex;

    while (blockEnd + 1 < lines.length && lines[blockEnd + 1].trim() !== "") {
      blockEnd += 1;
    }

    return {
      markdown: rawBlockPlaceholder(
        lines.slice(startIndex, blockEnd + 1).join("\n"),
      ),
      endIndex: blockEnd,
    };
  }

  return {
    markdown: rawBlockPlaceholder(
      lines.slice(startIndex, endIndex + 1).join("\n"),
    ),
    endIndex,
  };
}

/** An HTML comment block, kept verbatim up to the line that closes it. */
function processHtmlComment(
  lines: string[],
  startIndex: number,
): ContainerReplacement | null {
  for (let index = startIndex; index < lines.length; index++) {
    const searchFrom = index === startIndex ? 4 : 0;

    if (lines[index].indexOf("-->", searchFrom) !== -1) {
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

const TAG_START = /^<\/?([a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*)?)(?=[\s/>]|$)/i;

// CommonMark HTML block start conditions 1 and 6, plus a few elements the
// docs use as blocks. Custom elements (`ck:card`, `code-switcher`) are
// blocks too. Other tags only start a block when alone on their line.
const HTML_BLOCK_TAGS = new Set(
  (
    "address article aside base basefont blockquote body caption center col " +
    "colgroup dd details dialog dir div dl dt fieldset figcaption figure " +
    "footer form frame frameset h1 h2 h3 h4 h5 h6 head header hr html " +
    "iframe legend li link main menu menuitem nav noframes ol optgroup " +
    "option p param search section summary table tbody td tfoot th thead " +
    "title tr track ul pre script style textarea template video audio " +
    "picture canvas svg button select input label img meta"
  ).split(" "),
);

const VOID_TAGS = new Set(
  "area base br col embed hr img input link meta param source track wbr".split(
    " ",
  ),
);

function isHtmlBlockStart(
  line: string,
  name: string,
  afterBlank: boolean,
): boolean {
  const lowerName = name.toLowerCase();

  // A lone tag on its line (CommonMark condition 7) cannot interrupt a
  // paragraph, so it only starts a block after a blank line.
  return (
    HTML_BLOCK_TAGS.has(lowerName) ||
    lowerName.includes("-") ||
    lowerName.includes(":") ||
    (afterBlank && /^<\/?[a-z][a-z0-9:-]*(?:\s[^>]*)?\/?>\s*$/i.test(line))
  );
}

/**
 * Index of the line holding the tag that closes the element opened at the
 * start of `lines[startIndex]` (the opening line itself for a void or
 * self-closing element), or -1. Same-name elements nest; fenced code
 * between them is skipped.
 */
function findElementEnd(
  lines: string[],
  startIndex: number,
  name: string,
): number {
  if (lines[startIndex].startsWith("</")) {
    return startIndex;
  }

  const escapedName = escapeRegExp(name);
  const tagPattern = new RegExp(
    `<(/?)${escapedName}(?=[\\s/>]|$)((?:"[^"]*"|'[^']*'|[^'">])*)(>?)`,
    "gi",
  );
  let depth = 0;
  let pendingOpen = false;
  let fence: Fence | null = null;

  for (let index = startIndex; index < lines.length; index++) {
    let line = lines[index];

    if (fence) {
      if (closesFence(line, fence)) {
        fence = null;
      }

      continue;
    }

    if (index > startIndex && !pendingOpen) {
      const openedFence = opensFence(line);

      if (openedFence) {
        fence = openedFence;
        continue;
      }
    }

    // The rest of an opening tag that spans lines: find where it ends.
    if (pendingOpen) {
      const end = line.match(/^(?:"[^"]*"|'[^']*'|[^'">])*>/);

      if (!end) {
        continue;
      }

      pendingOpen = false;

      if (end[0].endsWith("/>") || VOID_TAGS.has(name.toLowerCase())) {
        depth -= 1;
      }

      if (depth === 0) {
        return index;
      }

      line = line.slice(end[0].length);
    }

    for (const match of line.matchAll(tagPattern)) {
      const [, closing, attributes, end] = match;

      if (closing) {
        depth -= 1;
      } else if (!end) {
        depth += 1;
        pendingOpen = true;
        break;
      } else if (
        !attributes.endsWith("/") &&
        !VOID_TAGS.has(name.toLowerCase())
      ) {
        depth += 1;
      }

      if (depth === 0) {
        return index;
      }
    }

    if (depth <= 0 && !pendingOpen) {
      return index;
    }
  }

  return -1;
}

/**
 * An HTML block or container indented under a list item (or by up to three
 * spaces). The indentation is removed for processing and put back on every
 * line of the result, so the block stays where it was.
 */
function processIndentedBlock(
  lines: string[],
  startIndex: number,
  handlers: ScannerHandlers,
): ContainerReplacement | null {
  const indent = lines[startIndex].match(/^[ \t]+/)![0];
  const dedented: string[] = [];

  for (let index = startIndex; index < lines.length; index++) {
    const line = lines[index];

    if (line.trim() !== "" && !line.startsWith(indent)) {
      break;
    }

    dedented.push(line.startsWith(indent) ? line.slice(indent.length) : "");
  }

  const replacement =
    processContainer(dedented, 0, handlers) ??
    processRawBlock(dedented, 0, handlers);

  if (!replacement) {
    return null;
  }

  const endIndex = startIndex + replacement.endIndex;
  const markdown = replacement.markdown
    .split("\n")
    .map((line) => (line ? indent + line : line))
    .join("\n");

  return {
    markdown: withBlankBoundaries(lines, startIndex, endIndex, markdown),
    endIndex,
  };
}

/** Separates a block from neighbouring lines it would otherwise join. */
function withBlankBoundaries(
  lines: string[],
  startIndex: number,
  endIndex: number,
  markdown: string,
): string {
  const leading =
    startIndex > 0 &&
    lines[startIndex - 1].trim() !== "" &&
    !markdown.startsWith("\n")
      ? "\n"
      : "";
  const trailing =
    endIndex < lines.length - 1 &&
    lines[endIndex + 1].trim() !== "" &&
    !markdown.endsWith("\n")
      ? "\n"
      : "";

  return leading + markdown + trailing;
}

function dedent(line: string, indent: string | undefined): string {
  return indent && line.startsWith(indent) ? line.slice(indent.length) : line;
}

function isListItem(line: string): boolean {
  return /^(?:[*+-]|\d+[.)])[ \t]/.test(line);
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
    .map((line) => line.replace(CONTAINER_INDENT, ""))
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

// Container content is indented one level: a tab, or four spaces.
const CONTAINER_INDENT = /^(?:\t| {1,4})/;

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
    const line = lines[index].replace(CONTAINER_INDENT, "");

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
  const htmlSources: string[] = [];

  if (handlers.preserveHtml && line.includes("<")) {
    line = protectInlineHtml(line, htmlSources);
  }

  if (!inlineDirectives || !line.includes("{@")) {
    return restoreInlineHtml(line, htmlSources);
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

  return restoreInlineHtml(result + line.slice(cursor), htmlSources);
}

const INLINE_TAG =
  /<(\/?)([a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*)?)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;

// Inline elements the Markdown model already round-trips. Only a bare tag
// pair is left to the Markdown processor; anything with attributes is
// preserved, since the model would drop the attributes.
const NATIVE_INLINE_TAGS = new Set([
  "strong",
  "b",
  "em",
  "i",
  "code",
  "s",
  "del",
]);

const HTML_PLACEHOLDER = /\uE000(\d+)\uE001/g;

/**
 * Swaps inline HTML outside code spans for placeholders, recording each
 * source: a whole element when its closing tag is on the same line,
 * otherwise the lone tag. The placeholders keep directive scanning out of
 * tag attributes; `restoreInlineHtml` turns them into raw inline sources.
 */
function protectInlineHtml(line: string, sources: string[]): string {
  const spans = findCodeSpans(line);

  line = line.replace(/<!--[\s\S]*?-->/g, (comment, offset: number) => {
    if (insideSpan(spans, offset)) {
      return comment;
    }

    sources.push(comment);

    return `\uE000${sources.length - 1}\uE001`;
  });

  const tagSpans = findCodeSpans(line);
  const tags = [...line.matchAll(INLINE_TAG)].filter(
    (match) => !insideSpan(tagSpans, match.index),
  );
  let result = "";
  let cursor = 0;

  for (let tagIndex = 0; tagIndex < tags.length; tagIndex++) {
    const tag = tags[tagIndex];

    if (tag.index < cursor) {
      continue;
    }

    const [source, closing, name, attributes] = tag;
    const lowerName = name.toLowerCase();
    let end = tag.index + source.length;

    if (
      !closing &&
      !attributes.trim().endsWith("/") &&
      !VOID_TAGS.has(lowerName)
    ) {
      const closeIndex = findInlineClose(tags, tagIndex, lowerName);

      if (closeIndex !== -1) {
        if (NATIVE_INLINE_TAGS.has(lowerName) && attributes.trim() === "") {
          continue;
        }

        end = tags[closeIndex].index + tags[closeIndex][0].length;
      }
    } else if (closing && NATIVE_INLINE_TAGS.has(lowerName)) {
      continue;
    }

    sources.push(line.slice(tag.index, end));
    result +=
      line.slice(cursor, tag.index) + `\uE000${sources.length - 1}\uE001`;
    cursor = end;
  }

  return result + line.slice(cursor);
}

function findInlineClose(
  tags: RegExpExecArray[] | RegExpMatchArray[],
  openIndex: number,
  name: string,
): number {
  let depth = 0;

  for (let index = openIndex; index < tags.length; index++) {
    const [, closing, tagName, attributes] = tags[index];

    if (tagName.toLowerCase() !== name) {
      continue;
    }

    if (closing) {
      depth -= 1;
    } else if (!attributes.trim().endsWith("/")) {
      depth += 1;
    }

    if (depth === 0) {
      return index;
    }
  }

  return -1;
}

function restoreInlineHtml(line: string, sources: string[]): string {
  if (!sources.length) {
    return line;
  }

  return line.replace(HTML_PLACEHOLDER, (_match, index: string) => {
    const source = sources[Number(index)];

    return `<span data-docs-inline-raw="${escapeHtmlAttribute(source)}">${escapeHtmlText(source)}</span>`;
  });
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
