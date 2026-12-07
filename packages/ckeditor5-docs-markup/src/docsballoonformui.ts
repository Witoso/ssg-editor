import { ContextualBalloon, Plugin, type PluginDependencies } from "ckeditor5";
import DocsFormView, { type DocsFormViewOptions } from "./docsformview.js";

/**
 * Shared balloon-form behavior for the docs features: shows a
 * {@link DocsFormView} pinned to the selection, auto-opens when the
 * selection enters the feature's context (for example, a selected widget),
 * and routes submit/remove/cancel.
 */
export default abstract class DocsBalloonFormUI extends Plugin {
  public static get requires(): PluginDependencies {
    return [ContextualBalloon] as const;
  }

  private _form: DocsFormView | null = null;

  /** Options for the form view — label of the field, remove button. */
  protected abstract getFormOptions(): DocsFormViewOptions;

  /**
   * The value the form edits at the current selection, or `null` when the
   * selection is not in this feature's context (which hides the form).
   */
  protected abstract getActiveValue(): string | null;

  /** Applies a submitted non-empty value. */
  protected abstract onSubmit(value: string): void;

  /** Handles the optional Remove button. */
  protected onRemove(): void {}

  public override destroy(): void {
    super.destroy();

    this._form?.destroy();
  }

  /**
   * Makes the form follow the selection: it opens when the selection enters
   * the feature context and closes when it leaves. Reacts to ui#update —
   * selection attributes are not reliable yet during change:range. Only
   * transitions are handled so the form is not torn down while the user
   * fills it in for newly created content.
   */
  protected enableAutoShow(): void {
    let previouslyActive = false;

    this.listenTo(this.editor.ui, "update", () => {
      const active = this.getActiveValue() !== null;

      if (active && !previouslyActive) {
        this.showForm();
      } else if (!active && previouslyActive) {
        this.hideForm();
      }

      previouslyActive = active;
    });
  }

  protected showForm(): void {
    if (!this._form) {
      this._form = this._createForm();
    }

    if (this._balloon.hasView(this._form)) {
      return;
    }

    this._balloon.add({
      view: this._form,
      position: this._getBalloonPositionData(),
    });

    this._form.target = this.getActiveValue() ?? "";
    this._form.focus();
  }

  protected hideForm(): void {
    if (this._form && this._balloon.hasView(this._form)) {
      this._balloon.remove(this._form);
    }
  }

  private get _balloon(): ContextualBalloon {
    return this.editor.plugins.get(ContextualBalloon);
  }

  private _createForm(): DocsFormView {
    const editor = this.editor;
    const form = new DocsFormView(editor.locale, this.getFormOptions());

    this.listenTo(form, "submit", () => {
      const value = form.target.trim();

      if (value) {
        this.onSubmit(value);
      }

      this.hideForm();
      editor.editing.view.focus();
    });

    if (form.removeButton) {
      this.listenTo(form.removeButton, "execute", () => {
        this.onRemove();
        this.hideForm();
        editor.editing.view.focus();
      });
    }

    this.listenTo(form, "cancel", () => {
      this.hideForm();
      editor.editing.view.focus();
    });

    return form;
  }

  private _getBalloonPositionData() {
    const view = this.editor.editing.view;

    return {
      target: () =>
        view.domConverter.viewRangeToDom(
          view.document.selection.getFirstRange()!,
        ),
    };
  }
}
