import { Command, type ModelElement } from "ckeditor5";

export type DocsRawElementName = "docsRawBlock" | "docsRawInline";

/** Inserts or updates one of the preserve-only raw source widgets. */
export default class DocsRawCommand extends Command {
  declare public value: string | null;

  public constructor(
    editor: ConstructorParameters<typeof Command>[0],
    private readonly elementName: DocsRawElementName,
  ) {
    super(editor);
  }

  public override refresh(): void {
    const model = this.editor.model;
    const selection = model.document.selection;
    const selected = getSelectedRawElement(selection, this.elementName);

    this.value = selected
      ? String(selected.getAttribute("source") ?? "")
      : null;
    this.isEnabled =
      selected !== null ||
      model.schema.findAllowedParent(
        selection.getFirstPosition()!,
        this.elementName,
      ) !== null;
  }

  public override execute(source: string): void {
    const model = this.editor.model;

    model.change((writer) => {
      const selected = getSelectedRawElement(
        model.document.selection,
        this.elementName,
      );

      if (selected) {
        writer.setAttribute("source", source, selected);
      } else {
        model.insertContent(writer.createElement(this.elementName, { source }));
      }
    });
  }
}

function getSelectedRawElement(
  selection: { getSelectedElement(): ModelElement | null },
  elementName: DocsRawElementName,
): ModelElement | null {
  const selected = selection.getSelectedElement();

  return selected?.is("element", elementName) ? selected : null;
}
