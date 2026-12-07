import {
  ViewDocumentFragment,
  ViewUpcastWriter,
  type DataProcessor,
  type MatcherPattern,
} from "ckeditor5";
import {
  preprocessMarkdown,
  type ScannerHandlers,
} from "./directivescanner.js";
import { TokenMap } from "./tokens.js";

/**
 * A single reduction step of the view→markdown trip: replaces the docs
 * constructs it owns with opaque tokens registered in the map.
 */
export type ViewReducer = (
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
) => void;

/**
 * Provides the directive handlers and view reducers the processor applies —
 * implemented by the `DocsMarkdown` plugin.
 */
export type DocsMarkdownRegistry = {
  readonly scannerHandlers: ScannerHandlers;
  readonly viewReducers: readonly ViewReducer[];
};

type HtmlKeepingDataProcessor = DataProcessor & {
  keepHtml?: (element: keyof HTMLElementTagNameMap) => void;
};

/**
 * Wraps the markdown data processor (the frontmatter-plugin pattern):
 * markdown→view rewrites `{@…}` directives to HTML placeholders before the
 * inner processor parses them; view→markdown reduces the docs constructs to
 * opaque tokens, lets the inner processor stringify, and expands the tokens
 * back to directive text. Tokens are used because remark-stringify escapes
 * `<`, `~`, `_` and friends in literal text.
 */
export default class DocsMarkdownDataProcessor implements DataProcessor {
  private readonly _markdownProcessor: DataProcessor;
  private readonly _registry: DocsMarkdownRegistry;

  public constructor(
    markdownProcessor: DataProcessor,
    registry: DocsMarkdownRegistry,
  ) {
    this._markdownProcessor = markdownProcessor;
    this._registry = registry;
  }

  public get innerProcessor(): DataProcessor {
    return this._markdownProcessor;
  }

  public get skipComments(): boolean | undefined {
    return this._markdownProcessor.skipComments;
  }

  public set skipComments(value: boolean | undefined) {
    this._markdownProcessor.skipComments = value;
  }

  public toView(data: string): ViewDocumentFragment {
    return this._markdownProcessor.toView(
      preprocessMarkdown(data, this._registry.scannerHandlers),
    );
  }

  public toData(viewFragment: ViewDocumentFragment): string {
    const tokens = new TokenMap();
    const fragment = cloneFragment(viewFragment);
    const writer = new ViewUpcastWriter(fragment.document);

    for (const reduce of this._registry.viewReducers) {
      reduce(fragment, writer, tokens);
    }

    return tokens.expand(this._markdownProcessor.toData(fragment));
  }

  public registerRawContentMatcher(pattern: MatcherPattern): void {
    this._markdownProcessor.registerRawContentMatcher(pattern);
  }

  public useFillerType(type: "default" | "marked"): void {
    this._markdownProcessor.useFillerType(type);
  }

  public keepHtml(element: keyof HTMLElementTagNameMap): void {
    const markdownProcessor = this
      ._markdownProcessor as HtmlKeepingDataProcessor;

    markdownProcessor.keepHtml?.(element);
  }
}

function cloneFragment(fragment: ViewDocumentFragment): ViewDocumentFragment {
  return new ViewDocumentFragment(
    fragment.document,
    Array.from(fragment.getChildren()).map((child) => child._clone(true)),
  );
}
