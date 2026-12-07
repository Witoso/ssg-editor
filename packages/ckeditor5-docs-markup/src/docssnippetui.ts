import { ButtonView, IconMedia } from "ckeditor5";
import DocsBalloonFormUI from "./docsballoonformui.js";
import type { DocsFormViewOptions } from "./docsformview.js";

import "../theme/docssnippet.css";

export default class DocsSnippetUI extends DocsBalloonFormUI {
  public static get pluginName() {
    return "DocsSnippetUI" as const;
  }

  public init(): void {
    const editor = this.editor;
    const t = editor.t;

    editor.ui.componentFactory.add("docsSnippet", (locale) => {
      const command = editor.commands.get("docsSnippet")!;
      const button = new ButtonView(locale);

      button.set({
        label: t("Docs snippet"),
        icon: IconMedia,
        tooltip: true,
      });

      button.bind("isEnabled").to(command, "isEnabled");
      button.bind("isOn").to(command, "value", (value) => !!value);

      this.listenTo(button, "execute", () => this.showForm());

      return button;
    });

    this.enableAutoShow();
  }

  protected getFormOptions(): DocsFormViewOptions {
    return {
      fieldLabel: this.editor.t("Snippet path"),
      withRemoveButton: false,
    };
  }

  protected getActiveValue(): string | null {
    const selectedElement =
      this.editor.model.document.selection.getSelectedElement();

    if (!selectedElement?.is("element", "docsSnippet")) {
      return null;
    }

    return String(selectedElement.getAttribute("path") ?? "");
  }

  protected onSubmit(value: string): void {
    this.editor.execute("docsSnippet", value);
  }
}
