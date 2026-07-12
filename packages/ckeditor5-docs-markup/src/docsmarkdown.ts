import { Plugin } from "ckeditor5";
import type {
  InlineDirectiveHandler,
  ScannerHandlers,
} from "./directivescanner.js";
import DocsMarkdownDataProcessor, {
  type ViewReducer,
} from "./docsmarkdowndataprocessor.js";

/**
 * Base plugin shared by all docs-markup features. It holds the directive
 * registry the feature plugins contribute to during `init()`, and wraps the
 * markdown data processor in `afterInit()` — after every feature had the
 * chance to register its handlers.
 */
export default class DocsMarkdown extends Plugin {
  public static get pluginName() {
    return "DocsMarkdown" as const;
  }

  public static get requires() {
    return ["Markdown"] as const;
  }

  private readonly _inlineDirectives = new Map<
    string,
    InlineDirectiveHandler
  >();

  private readonly _viewReducers: ViewReducer[] = [];

  /**
   * Registers a markdown→HTML rewrite for an inline `{@name …}` directive.
   */
  public registerInlineDirective(
    name: string,
    handler: InlineDirectiveHandler,
  ): void {
    this._inlineDirectives.set(name, handler);
  }

  /**
   * Registers a view→token reduction applied to the data view fragment
   * before it is handed to the markdown processor.
   */
  public registerViewReducer(reducer: ViewReducer): void {
    this._viewReducers.push(reducer);
  }

  public get scannerHandlers(): ScannerHandlers {
    return {
      inlineDirectives: this._inlineDirectives,
    };
  }

  public get viewReducers(): readonly ViewReducer[] {
    return this._viewReducers;
  }

  public afterInit(): void {
    const editor = this.editor;

    if (editor.data.processor instanceof DocsMarkdownDataProcessor) {
      return;
    }

    editor.data.processor = new DocsMarkdownDataProcessor(
      editor.data.processor,
      this,
    );
  }
}
