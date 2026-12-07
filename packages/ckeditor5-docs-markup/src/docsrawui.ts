import {
  ButtonView,
  ContextualBalloon,
  IconCode,
  IconCodeBlock,
} from "ckeditor5";
import DocsBalloonFormUI from "./docsballoonformui.js";
import DocsRawBlockEditing from "./docsrawblockediting.js";
import type { DocsFormViewOptions } from "./docsformview.js";
import type { DocsRawElementName } from "./docsrawcommand.js";

abstract class DocsRawUI extends DocsBalloonFormUI {
  protected abstract readonly componentName: "docsRawBlock" | "docsRawInline";
  protected abstract readonly elementName: DocsRawElementName;
  protected abstract readonly buttonLabel: string;
  protected abstract readonly fieldLabel: string;
  protected abstract readonly icon: string;

  public init(): void {
    const editor = this.editor;

    editor.ui.componentFactory.add(this.componentName, (locale) => {
      const command = editor.commands.get(this.componentName)!;
      const button = new ButtonView(locale);

      button.set({
        label: editor.t(this.buttonLabel),
        icon: this.icon,
        tooltip: true,
      });
      button.bind("isEnabled").to(command, "isEnabled");
      button.bind("isOn").to(command, "value", (value) => value !== null);
      this.listenTo(button, "execute", () => this.showForm());

      return button;
    });

    this.enableAutoShow();
  }

  protected getFormOptions(): DocsFormViewOptions {
    return {
      fieldLabel: this.editor.t(this.fieldLabel),
      withRemoveButton: true,
    };
  }

  protected getActiveValue(): string | null {
    const selected = this.editor.model.document.selection.getSelectedElement();

    return selected?.is("element", this.elementName)
      ? String(selected.getAttribute("source") ?? "")
      : null;
  }

  protected onSubmit(value: string): void {
    this.editor.execute(this.componentName, value);
  }

  protected override onRemove(): void {
    this.editor.model.deleteContent(this.editor.model.document.selection);
  }
}

export class DocsRawBlockUI extends DocsRawUI {
  public static get pluginName() {
    return "DocsRawBlockUI" as const;
  }

  public static override get requires() {
    return [DocsRawBlockEditing, ContextualBalloon] as const;
  }

  protected readonly componentName = "docsRawBlock" as const;
  protected readonly elementName = "docsRawBlock" as const;
  protected readonly buttonLabel = "Block raw";
  protected readonly fieldLabel = "Block source";
  protected readonly icon = IconCodeBlock;
}

export class DocsRawInlineUI extends DocsRawUI {
  public static get pluginName() {
    return "DocsRawInlineUI" as const;
  }

  public static override get requires() {
    return [DocsRawBlockEditing, ContextualBalloon] as const;
  }

  protected readonly componentName = "docsRawInline" as const;
  protected readonly elementName = "docsRawInline" as const;
  protected readonly buttonLabel = "Inline raw";
  protected readonly fieldLabel = "Inline source";
  protected readonly icon = IconCode;
}
