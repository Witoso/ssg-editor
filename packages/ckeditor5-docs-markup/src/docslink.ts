import { Plugin } from "ckeditor5";
import DocsLinkEditing from "./docslinkediting.js";

/**
 * Full round-trip support for the `{@link target [label]}` directive of the
 * CKEditor 5 docs markdown dialect through CKEditor's native link feature.
 */
export default class DocsLink extends Plugin {
  public static get pluginName() {
    return "DocsLink" as const;
  }

  public static get requires() {
    return [DocsLinkEditing] as const;
  }
}
