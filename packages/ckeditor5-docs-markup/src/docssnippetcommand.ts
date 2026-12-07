import { Command, type ModelElement } from "ckeditor5";

/**
 * Inserts a `{@snippet}` block at the selection, or updates the path of the
 * currently selected snippet widget.
 */
export default class DocsSnippetCommand extends Command {
  declare public value: string | null;

  public override refresh(): void {
    const model = this.editor.model;
    const selection = model.document.selection;
    const selectedSnippet = getSelectedSnippet(selection);

    this.value = selectedSnippet
      ? String(selectedSnippet.getAttribute("path") ?? "")
      : null;
    this.isEnabled =
      selectedSnippet !== null ||
      model.schema.findAllowedParent(
        selection.getFirstPosition()!,
        "docsSnippet",
      ) !== null;
  }

  public override execute(path: string): void {
    const model = this.editor.model;

    model.change((writer) => {
      const selectedSnippet = getSelectedSnippet(model.document.selection);

      if (selectedSnippet) {
        writer.setAttribute("path", path, selectedSnippet);
      } else {
        model.insertContent(writer.createElement("docsSnippet", { path }));
      }
    });
  }
}

function getSelectedSnippet(selection: {
  getSelectedElement(): ModelElement | null;
}): ModelElement | null {
  const element = selection.getSelectedElement();

  return element?.is("element", "docsSnippet") ? element : null;
}
