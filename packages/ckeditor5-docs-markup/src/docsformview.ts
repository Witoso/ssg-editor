import {
  ButtonView,
  createLabeledInputText,
  KeystrokeHandler,
  LabeledFieldView,
  submitHandler,
  View,
  type InputTextView,
  type Locale,
} from "ckeditor5";

export type DocsFormViewOptions = {
  fieldLabel: string;
  withRemoveButton: boolean;
};

/**
 * A minimal balloon form shared by the docs features: one text field plus
 * Save and (optionally) Remove buttons. Fires `submit` (via the form
 * element) and `cancel` (Esc).
 */
export default class DocsFormView extends View {
  public readonly targetInput: LabeledFieldView<InputTextView>;
  public readonly saveButton: ButtonView;
  public readonly removeButton: ButtonView | null;
  public readonly keystrokes = new KeystrokeHandler();

  public constructor(locale: Locale, options: DocsFormViewOptions) {
    super(locale);

    const t = locale.t;

    this.targetInput = new LabeledFieldView(locale, createLabeledInputText);
    this.targetInput.label = options.fieldLabel;

    this.saveButton = new ButtonView(locale);
    this.saveButton.set({
      label: t("Save"),
      withText: true,
      type: "submit",
      class: "ck-button-save",
    });

    this.removeButton = options.withRemoveButton
      ? new ButtonView(locale)
      : null;

    if (this.removeButton) {
      this.removeButton.set({
        label: t("Remove"),
        withText: true,
        class: "ck-button-cancel",
      });
    }

    this.setTemplate({
      tag: "form",
      attributes: {
        class: ["ck", "ck-docs-form"],
        tabindex: "-1",
      },
      children: [
        this.targetInput,
        this.saveButton,
        ...(this.removeButton ? [this.removeButton] : []),
      ],
    });

    this.keystrokes.set("Esc", (_data, cancel) => {
      this.fire("cancel");
      cancel();
    });
  }

  public override render(): void {
    super.render();

    submitHandler({ view: this });

    this.keystrokes.listenTo(this.element!);
  }

  public override destroy(): void {
    this.keystrokes.destroy();

    super.destroy();
  }

  public focus(): void {
    this.targetInput.focus();
  }

  public get target(): string {
    return (
      this.targetInput.fieldView.element?.value ??
      this.targetInput.fieldView.value ??
      ""
    );
  }

  public set target(value: string) {
    this.targetInput.fieldView.value = value;

    if (this.targetInput.fieldView.element) {
      this.targetInput.fieldView.element.value = value;
    }
  }
}
