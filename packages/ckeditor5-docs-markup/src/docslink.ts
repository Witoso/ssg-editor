import { Plugin } from "ckeditor5";
import DocsLinkEditing from "./docslinkediting.js";
import DocsLinkUI from "./docslinkui.js";

/**
 * Full round-trip support for the `{@link target [label]}` directive of the
 * CKEditor 5 docs markdown dialect, edited like a native link.
 */
export default class DocsLink extends Plugin {
  public static get pluginName() {
    return "DocsLink" as const;
  }

  public static get requires() {
    return [DocsLinkEditing, DocsLinkUI] as const;
  }
}
