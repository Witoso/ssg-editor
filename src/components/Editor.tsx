import { useRef } from "react";

import { CKEditor } from "@ckeditor/ckeditor5-react";
import { DecoupledEditor } from "ckeditor5";

import { saveStatus, setSaveStatus } from "./savingStore.js";
import { saveFile } from "./editorSave.js";
import { buildEditorConfig } from "./editorConfig.js";
import type { EditorMode } from "@/lib/modes";

import "ckeditor5/ckeditor5.css";
import "@witoso/ckeditor5-frontmatter/index.css";
import "@witoso/ckeditor5-docs-markup/index.css";

import "./Editor.css";

const CRASH_LOCK_ID = "ssge-editor-crashed";

type EditorProps = {
  content: string;
  filePath: string;
  mode?: EditorMode;
  contentClasses?: string[];
  onReady?: (editor: DecoupledEditor) => void;
};

export function Editor({
  content,
  filePath,
  mode = "default",
  contentClasses = [],
  onReady,
}: EditorProps) {
  const editorRef = useRef<DecoupledEditor | null>(null);
  const editorToolbarRef = useRef<HTMLDivElement>(null);

  return (
    <div className="ssge-editor">
      <div className="editor-container__toolbar" ref={editorToolbarRef}></div>
      <div className="ssge-editor__editable-shell">
        <div className={["prose", "w-full", ...contentClasses].join(" ")}>
          <CKEditor
            editor={DecoupledEditor}
            // Pass the file content as the editor's initial data instead of
            // calling setData() in onReady: a programmatic setData fires the
            // document's change:data event, which Autosave treats as an edit
            // and immediately saves the freshly opened file. Initial data is
            // the baseline and does not trigger a save.
            data={content}
            config={{
              ...buildEditorConfig(mode),
              autosave: {
                save(editor) {
                  return saveFile(
                    filePath,
                    (editor as DecoupledEditor).getData(),
                  );
                },
              },
            }}
            onReady={(editor) => {
              editorRef.current = editor as DecoupledEditor;
              onReady?.(editor as DecoupledEditor);

              const pendingActions = editor.plugins.get("PendingActions");
              pendingActions.on(
                "change:hasAny",
                (_evt, _propertyName, hasAny) => {
                  setSaveStatus(hasAny ? "saving" : "idle");
                },
              );

              const toolbar = editor.ui?.view?.toolbar;
              if (editorToolbarRef?.current && toolbar?.element) {
                editorToolbarRef.current.appendChild(toolbar.element);
              }
            }}
            // CKEditor 49 dropped the Watchdog, so a crashed editor is no
            // longer rebuilt behind our back. Its model may be inconsistent,
            // so stop editing (no more autosaves overwrite the file with it)
            // and tell the user. The last good save is on disk. A failed
            // start has no editor to lock but needs the same reload.
            onError={(error, { phase }) => {
              console.error(`CKEditor ${phase} error:`, error);
              editorRef.current?.enableReadOnlyMode(CRASH_LOCK_ID);
              saveStatus.set("crashed");
            }}
          />
        </div>
      </div>
    </div>
  );
}
