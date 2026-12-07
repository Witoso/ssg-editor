import { Plugin } from "ckeditor5";
import DocsSnippetEditing from "./docssnippetediting.js";
import DocsSnippetUI from "./docssnippetui.js";

/**
 * The `{@snippet path}` directive of the CKEditor 5 docs markdown dialect,
 * shown as a minimal card widget with an editable path.
 */
export default class DocsSnippet extends Plugin {
  public static get pluginName() {
    return "DocsSnippet" as const;
  }

  public static get requires() {
    return [DocsSnippetEditing, DocsSnippetUI] as const;
  }
}
