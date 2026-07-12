import { ButtonView, ContextualBalloon, IconLink, Plugin } from "ckeditor5";
import { DOCS_LINK_ATTRIBUTE } from "./docslinkediting.js";
import DocsLinkFormView from "./docslinkformview.js";

import "../theme/docslink.css";

export default class DocsLinkUI extends Plugin {
  public static get pluginName() {
    return "DocsLinkUI" as const;
  }

  public static get requires() {
    return [ContextualBalloon] as const;
  }

  private _form: DocsLinkFormView | null = null;

  public init(): void {
    const editor = this.editor;
    const t = editor.t;

    editor.ui.componentFactory.add("docsLink", (locale) => {
      const command = editor.commands.get("docsLink")!;
      const button = new ButtonView(locale);

      button.set({
        label: t("Docs link"),
        icon: IconLink,
        tooltip: true,
      });

      button.bind("isEnabled").to(command, "isEnabled");
      button.bind("isOn").to(command, "value", (value) => !!value);

      this.listenTo(button, "execute", () => this._showForm());

      return button;
    });

    // Show the form when the caret enters a docs link, hide it when the
    // selection leaves one. This reacts to ui#update (after rendering) —
    // selection attributes are not reliable yet during change:range. Only
    // transitions are handled so the form is not torn down while the user
    // fills it in for a brand-new link.
    let previouslyInLink = false;

    this.listenTo(editor.ui, "update", () => {
      const selection = editor.model.document.selection;
      const inLink =
        selection.isCollapsed && selection.hasAttribute(DOCS_LINK_ATTRIBUTE);

      if (inLink && !previouslyInLink) {
        this._showForm();
      } else if (!inLink && previouslyInLink) {
        this._hideForm();
      }

      previouslyInLink = inLink;
    });
  }

  public override destroy(): void {
    super.destroy();

    this._form?.destroy();
  }

  private get _balloon(): ContextualBalloon {
    return this.editor.plugins.get(ContextualBalloon);
  }

  private _createForm(): DocsLinkFormView {
    const editor = this.editor;
    const form = new DocsLinkFormView(editor.locale);

    this.listenTo(form, "submit", () => {
      const target = form.target.trim();

      if (target) {
        editor.execute("docsLink", target);
      }

      this._hideForm();
      editor.editing.view.focus();
    });

    this.listenTo(form.removeButton, "execute", () => {
      editor.execute("docsUnlink");
      this._hideForm();
      editor.editing.view.focus();
    });

    this.listenTo(form, "cancel", () => {
      this._hideForm();
      editor.editing.view.focus();
    });

    return form;
  }

  private _showForm(): void {
    if (!this._form) {
      this._form = this._createForm();
    }

    if (this._balloon.hasView(this._form)) {
      return;
    }

    const selection = this.editor.model.document.selection;
    const currentTarget =
      (selection.getAttribute(DOCS_LINK_ATTRIBUTE) as string | undefined) ?? "";

    this._balloon.add({
      view: this._form,
      position: this._getBalloonPositionData(),
    });

    this._form.target = currentTarget;
    this._form.focus();
  }

  private _hideForm(): void {
    if (this._form && this._balloon.hasView(this._form)) {
      this._balloon.remove(this._form);
    }
  }

  private _getBalloonPositionData() {
    const view = this.editor.editing.view;
    const viewRange = view.document.selection.getFirstRange()!;

    return {
      target: () => view.domConverter.viewRangeToDom(viewRange),
    };
  }
}
