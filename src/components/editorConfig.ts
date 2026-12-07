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
  ImageStyle,
  ImageTextAlternative,
  ImageToolbar,
  ImageUpload,
  Italic,
  Link,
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
  ImageStyle,
  ImageTextAlternative,
  ImageToolbar,
  ImageUpload,
  Italic,
  Link,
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
