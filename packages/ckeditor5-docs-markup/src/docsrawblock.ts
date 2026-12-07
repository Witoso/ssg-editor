import { Plugin } from "ckeditor5";
import DocsRawBlockEditing from "./docsrawblockediting.js";
import { DocsRawBlockUI, DocsRawInlineUI } from "./docsrawui.js";

/** Preserve-only block and inline widgets for CKEditor docs source. */
export default class DocsRawBlock extends Plugin {
  public static get pluginName() {
    return "DocsRawBlock" as const;
  }

  public static get requires() {
    return [DocsRawBlockEditing, DocsRawBlockUI, DocsRawInlineUI] as const;
  }
}
