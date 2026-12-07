import type DocsImage from "./docsimage.js";
import type DocsInfoBox from "./docsinfobox.js";
import type DocsInfoBoxCommand from "./docsinfoboxcommand.js";
import type DocsLink from "./docslink.js";
import type DocsLinkEditing from "./docslinkediting.js";
import type DocsMarkdown from "./docsmarkdown.js";
import type DocsRawBlock from "./docsrawblock.js";
import type DocsRawBlockEditing from "./docsrawblockediting.js";
import type DocsRawCommand from "./docsrawcommand.js";
import type { DocsRawBlockUI, DocsRawInlineUI } from "./docsrawui.js";
import type DocsSnippet from "./docssnippet.js";
import type DocsSnippetCommand from "./docssnippetcommand.js";
import type DocsSnippetEditing from "./docssnippetediting.js";
import type DocsSnippetUI from "./docssnippetui.js";
import type { DocsMarkdownConfig } from "./docsmarkdownconfig.js";

declare module "@ckeditor/ckeditor5-core" {
  interface PluginsMap {
    DocsMarkdown: DocsMarkdown;
    DocsLink: DocsLink;
    DocsLinkEditing: DocsLinkEditing;
    DocsSnippet: DocsSnippet;
    DocsSnippetEditing: DocsSnippetEditing;
    DocsSnippetUI: DocsSnippetUI;
    DocsImage: DocsImage;
    DocsInfoBox: DocsInfoBox;
    DocsRawBlock: DocsRawBlock;
    DocsRawBlockEditing: DocsRawBlockEditing;
    DocsRawBlockUI: DocsRawBlockUI;
    DocsRawInlineUI: DocsRawInlineUI;
  }

  interface CommandsMap {
    docsSnippet: DocsSnippetCommand;
    docsInfoBox: DocsInfoBoxCommand;
    docsRawBlock: DocsRawCommand;
    docsRawInline: DocsRawCommand;
  }

  interface EditorConfig {
    docsMarkdown?: DocsMarkdownConfig;
  }
}
