import CKEditorInspector from "@ckeditor/ckeditor5-inspector";
import {
  Autoformat,
  BlockQuote,
  Bold,
  ClassicEditor,
  Code,
  CodeBlock,
  Essentials,
  Heading,
  ImageBlock,
  ImageCaption,
  ImageTextAlternative,
  ImageToolbar,
  Italic,
  Link,
  List,
  Markdown,
  Paragraph,
  Table,
  TableToolbar,
} from "ckeditor5";

import {
  DocsImage,
  DocsInfoBox,
  DocsLink,
  DocsRawBlock,
  DocsSnippet,
} from "../src/index.js";

import "ckeditor5/ckeditor5.css";

// The sample document exercises every construct of the CKEditor 5 docs
// markdown dialect. Docs plugins are added to the plugin list as they land.
const SAMPLE_DOCUMENT = `# Editor placeholder

You can prompt the user, similar to the {@link features/merge-fields merge fields} feature or {@link module:editor-classic/classiceditor~ClassicEditor.create \`ClassicEditor.create()\`}.

## Demo

{@snippet features/placeholder}

{@img assets/img/editor-type-classic.png 800 Classic editor type.}

<info-box warning>
	This is a **warning** with a {@link features/placeholder link} inside.
</info-box>

<snippet-footer>
	This demo presents a limited set of features.
</snippet-footer>

\`\`\`js
// Directives inside code are left alone: {@link features/x}
\`\`\`
`;

declare global {
  interface Window {
    editor: ClassicEditor;
  }
}

ClassicEditor.create({
  attachTo: document.querySelector<HTMLElement>("#editor")!,
  licenseKey: "GPL",
  initialData: SAMPLE_DOCUMENT,
  placeholder: "Start writing...",
  plugins: [
    DocsLink,
    DocsSnippet,
    DocsImage,
    DocsInfoBox,
    DocsRawBlock,
    Markdown,
    Essentials,
    Autoformat,
    BlockQuote,
    Bold,
    Heading,
    ImageBlock,
    ImageCaption,
    ImageTextAlternative,
    ImageToolbar,
    Italic,
    Link,
    List,
    Paragraph,
    Table,
    TableToolbar,
    CodeBlock,
    Code,
  ],
  toolbar: [
    "heading",
    "|",
    "bold",
    "italic",
    "link",
    "docsSnippet",
    "docsInfoBox",
    "docsRawInline",
    "docsRawBlock",
    "code",
    "bulletedList",
    "numberedList",
    "|",
    "blockQuote",
    "insertTable",
    "codeBlock",
    "|",
    "undo",
    "redo",
  ],
  image: {
    toolbar: ["imageTextAlternative"],
  },
  table: {
    contentToolbar: ["tableColumn", "tableRow", "mergeTableCells"],
  },
})
  .then((editor) => {
    window.editor = editor;

    CKEditorInspector.attach(editor);
    window.console.log("CKEditor 5 is ready.", editor);
  })
  .catch((err) => {
    window.console.error(err.stack);
  });
