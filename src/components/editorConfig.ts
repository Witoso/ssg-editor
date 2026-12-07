import {
  Autoformat,
  AutoLink,
  Autosave,
  BalloonToolbar,
  BlockQuote,
  Bold,
  Code,
  CodeBlock,
  Essentials,
  Heading,
  HorizontalLine,
  HtmlEmbed,
  ImageBlock,
  ImageCaption,
  ImageInline,
  ImageStyle,
  ImageTextAlternative,
  ImageToolbar,
  ImageUpload,
  Italic,
  Link,
  LinkImage,
  List,
  ListProperties,
  Markdown,
  Paragraph,
  PasteFromMarkdownExperimental,
  PasteFromOffice,
  Strikethrough,
  Table,
  TableCaption,
  TableCellProperties,
  TableColumnResize,
  TableProperties,
  TableToolbar,
  TextTransformation,
  SimpleUploadAdapter,
  type EditorConfig,
} from "ckeditor5";

import { Frontmatter, FrontmatterToolbar } from "@witoso/ckeditor5-frontmatter";
import {
  DocsImage,
  DocsInfoBox,
  DocsLink,
  DocsRawBlock,
  DocsSnippet,
} from "@witoso/ckeditor5-docs-markup";
import type { EditorMode } from "@/lib/modes";

const basePlugins = [
  Autosave,
  Essentials,
  Frontmatter,
  FrontmatterToolbar,
  Autoformat,
  AutoLink,
  BalloonToolbar,
  BlockQuote,
  Bold,
  Code,
  CodeBlock,
  Heading,
  HorizontalLine,
  HtmlEmbed,
  ImageBlock,
  ImageCaption,
  ImageInline,
  ImageStyle,
  ImageTextAlternative,
  ImageToolbar,
  ImageUpload,
  Italic,
  Link,
  LinkImage,
  List,
  ListProperties,
  Markdown,
  Paragraph,
  PasteFromMarkdownExperimental,
  PasteFromOffice,
  Strikethrough,
  Table,
  TableCaption,
  TableCellProperties,
  TableColumnResize,
  TableProperties,
  TableToolbar,
  TextTransformation,
  SimpleUploadAdapter,
];

const baseToolbar = [
  "undo",
  "redo",
  "|",
  "frontmatter",
  "|",
  "heading",
  "|",
  "bold",
  "italic",
  "strikethrough",
  "code",
  "|",
  "link",
  "uploadImage",
  "insertTable",
  "blockQuote",
  "codeBlock",
  "htmlEmbed",
  "|",
  "bulletedList",
  "numberedList",
];

// Fence languages a code block keeps on save. A language missing from this
// list is rewritten to the first entry, so the list covers what Markdown
// sites (and the CKEditor 5 docs) actually use. The first entry has no
// class: a fence without a language stays without one.
const codeBlockLanguages = [
  { language: "none", label: "Plain text", class: "" },
  ...[
    ["js", "JavaScript (js)"],
    ["javascript", "JavaScript"],
    ["ts", "TypeScript (ts)"],
    ["typescript", "TypeScript"],
    ["jsx", "JSX"],
    ["tsx", "TSX"],
    ["html", "HTML"],
    ["css", "CSS"],
    ["scss", "SCSS"],
    ["json", "JSON"],
    ["bash", "Bash"],
    ["sh", "Shell (sh)"],
    ["shell", "Shell"],
    ["md", "Markdown (md)"],
    ["markdown", "Markdown"],
    ["vue", "Vue"],
    ["vue-html", "Vue HTML"],
    ["angular-ts", "Angular TS"],
    ["angular-html", "Angular HTML"],
    ["diff", "Diff"],
    ["js-diff", "JavaScript diff"],
    ["jsx-diff", "JSX diff"],
    ["vue-html-diff", "Vue HTML diff"],
    ["angular-html-diff", "Angular HTML diff"],
    ["yaml", "YAML"],
    ["toml", "TOML"],
    ["xml", "XML"],
    ["php", "PHP"],
    ["java", "Java"],
    ["python", "Python"],
    ["ruby", "Ruby"],
    ["c", "C"],
    ["cpp", "C++"],
    ["cs", "C#"],
    ["text", "Text"],
    ["plain", "Plain text (plain)"],
    ["plaintext", "Plain text (plaintext)"],
  ].map(([language, label]) => ({
    language,
    label,
    class: `language-${language}`,
  })),
];

const baseConfig: EditorConfig = {
  licenseKey: "GPL",
  plugins: basePlugins,
  balloonToolbar: [
    "bold",
    "italic",
    "|",
    "link",
    "|",
    "bulletedList",
    "numberedList",
  ],
  toolbar: baseToolbar,
  heading: {
    options: [
      {
        model: "paragraph",
        title: "Paragraph",
        class: "ck-heading_paragraph",
      },
      {
        model: "heading1",
        view: "h1",
        title: "Heading 1",
        class: "ck-heading_heading1",
      },
      {
        model: "heading2",
        view: "h2",
        title: "Heading 2",
        class: "ck-heading_heading2",
      },
      {
        model: "heading3",
        view: "h3",
        title: "Heading 3",
        class: "ck-heading_heading3",
      },
      {
        model: "heading4",
        view: "h4",
        title: "Heading 4",
        class: "ck-heading_heading4",
      },
      {
        model: "heading5",
        view: "h5",
        title: "Heading 5",
        class: "ck-heading_heading5",
      },
      {
        model: "heading6",
        view: "h6",
        title: "Heading 6",
        class: "ck-heading_heading6",
      },
    ],
  },
  ui: {
    poweredBy: {
      position: "inside",
      side: "right",
      verticalOffset: -10,
      horizontalOffset: 0,
      label: "Powered by",
    },
  },
  image: {
    toolbar: [
      "toggleImageCaption",
      "imageTextAlternative",
      "|",
      "imageStyle:alignBlockLeft",
      "imageStyle:block",
      "imageStyle:alignBlockRight",
    ],
    styles: {
      options: ["alignBlockLeft", "block", "alignBlockRight"],
    },
  },
  codeBlock: {
    languages: codeBlockLanguages,
  },
  simpleUpload: {
    uploadUrl: "/api/upload",
  },
  link: {
    addTargetToExternalLinks: true,
    defaultProtocol: "https://",
  },
  list: {
    properties: {
      styles: true,
      startIndex: true,
      reversed: true,
    },
  },
  placeholder: "Type or paste your content here!",
  table: {
    contentToolbar: [
      "tableColumn",
      "tableRow",
      "mergeTableCells",
      "tableProperties",
      "tableCellProperties",
    ],
  },
};

/** Builds the editor configuration for the selected content dialect. */
export function buildEditorConfig(mode: EditorMode): EditorConfig {
  if (mode !== "ckeditor5-docs") {
    return baseConfig;
  }

  return {
    ...baseConfig,
    plugins: [
      ...basePlugins,
      DocsLink,
      DocsSnippet,
      DocsImage,
      DocsInfoBox,
      DocsRawBlock,
    ],
    toolbar: [
      ...baseToolbar.slice(0, 13),
      "docsSnippet",
      "docsInfoBox",
      "docsRawInline",
      "docsRawBlock",
      ...baseToolbar.slice(13),
    ],
    link: {
      addTargetToExternalLinks: true,
      // Bare paths such as `features/link` are CKEditor docs targets.
      defaultProtocol: undefined,
    },
    docsMarkdown: {
      assetBaseUrl: "/__assets/",
    },
  };
}

// Kept for consumers that use the default static configuration directly.
export const editorConfig = buildEditorConfig("default");
