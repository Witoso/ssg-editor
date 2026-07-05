import { useEffect, useRef } from "react";

import { CKEditor } from "@ckeditor/ckeditor5-react";
import { DecoupledEditor } from "ckeditor5";

import { saveStatus } from "./savingStore.js";
import { saveFile } from "./editorSave.js";
import { handleExternalChange } from "./fileWatch.js";
import { editorConfig } from "./editorConfig.js";

import "ckeditor5/ckeditor5.css";
import "@witoso/ckeditor5-frontmatter/index.css";

import "./Editor.css";

type EditorProps = {
  content: string;
  filePath: string;
  /** sha256 of `content` as loaded from disk; the save conflict baseline. */
  baseHash: string;
};

export function Editor({ content, filePath, baseHash }: EditorProps) {
  const editorRef = useRef<DecoupledEditor | null>(null);
  const editorToolbarRef = useRef<HTMLDivElement>(null);
  const baseHashRef = useRef(baseHash);

  // The save status store outlives Astro's view transitions, so a stale
  // conflict from a previously open file must not leak into this session.
  useEffect(() => {
    saveStatus.set("idle");

    const source = new EventSource("/api/watch");
    source.onmessage = (event) => {
      const { path, hash } = JSON.parse(event.data) as {
        path: string;
        hash: string | null;
      };
      handleExternalChange({
        changedPath: path,
        diskHash: hash,
        filePath,
        baseHash: baseHashRef.current,
        reload: () => window.location.reload(),
      });
    };

    return () => source.close();
  }, [filePath]);

  const focusEditor = () => {
    editorRef.current?.editing.view.focus();
  };

  return (
    <div className="ssge-editor">
      <div className="editor-container__toolbar" ref={editorToolbarRef}></div>
      <div className="ssge-editor__editable-shell" onClick={focusEditor}>
        <div className="prose w-full">
          <CKEditor
            editor={DecoupledEditor}
            // Pass the file content as the editor's initial data instead of
            // calling setData() in onReady: a programmatic setData fires the
            // document's change:data event, which Autosave treats as an edit
            // and immediately saves the freshly opened file. Initial data is
            // the baseline and does not trigger a save.
            data={content}
            config={{
              ...editorConfig,
              autosave: {
                async save(editor) {
                  baseHashRef.current = await saveFile(
                    filePath,
                    (editor as DecoupledEditor).getData(),
                    baseHashRef.current,
                  );
                },
              },
            }}
            onReady={(editor) => {
              editorRef.current = editor as DecoupledEditor;

              const pendingActions = editor.plugins.get("PendingActions");
              pendingActions.on(
                "change:hasAny",
                (_evt, _propertyName, hasAny) => {
                  // A conflict is terminal until the page reloads; the
                  // settling pending action must not overwrite the banner.
                  if (saveStatus.get() === "conflict") {
                    return;
                  }
                  saveStatus.set(hasAny ? "saving" : "idle");
                },
              );

              const toolbar = editor.ui?.view?.toolbar;
              if (editorToolbarRef?.current && toolbar?.element) {
                editorToolbarRef.current.appendChild(toolbar.element);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
