import type DocsLink from "./docslink.js";
import type DocsLinkCommand from "./docslinkcommand.js";
import type DocsLinkEditing from "./docslinkediting.js";
import type DocsLinkUI from "./docslinkui.js";
import type DocsMarkdown from "./docsmarkdown.js";
import type DocsUnlinkCommand from "./docsunlinkcommand.js";

declare module "@ckeditor/ckeditor5-core" {
  interface PluginsMap {
    DocsMarkdown: DocsMarkdown;
    DocsLink: DocsLink;
    DocsLinkEditing: DocsLinkEditing;
    DocsLinkUI: DocsLinkUI;
  }

  interface CommandsMap {
    docsLink: DocsLinkCommand;
    docsUnlink: DocsUnlinkCommand;
  }
}
