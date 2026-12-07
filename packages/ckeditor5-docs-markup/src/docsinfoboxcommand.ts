import { Command, type ModelElement } from "ckeditor5";

/** Inserts an info box or changes the type of the active one. */
export default class DocsInfoBoxCommand extends Command {
  declare public value: string | null;

  public override refresh(): void {
    const model = this.editor.model;
    const selection = model.document.selection;
    const activeBox = getActiveInfoBox(selection.getFirstPosition());

    this.value = activeBox
      ? String(activeBox.getAttribute("docsInfoBoxType") ?? "")
      : null;
    this.isEnabled =
      activeBox !== null ||
      model.schema.findAllowedParent(
        selection.getFirstPosition()!,
        "docsInfoBox",
      ) !== null;
  }

  public override execute(type = ""): void {
    const model = this.editor.model;

    model.change((writer) => {
      const activeBox = getActiveInfoBox(
        model.document.selection.getFirstPosition(),
      );

      if (activeBox) {
        if (type) {
          writer.setAttribute("docsInfoBoxType", type, activeBox);
        } else {
          writer.removeAttribute("docsInfoBoxType", activeBox);
        }

        return;
      }

      const attributes = type ? { docsInfoBoxType: type } : undefined;
      const infoBox = writer.createElement("docsInfoBox", attributes);
      const paragraph = writer.createElement("paragraph");
      const selectionPosition = model.document.selection.getFirstPosition()!;
      const allowedParent = model.schema.findAllowedParent(
        selectionPosition,
        "docsInfoBox",
      )!;

      writer.append(paragraph, infoBox);
      if (selectionPosition.parent === allowedParent) {
        writer.insert(infoBox, selectionPosition);
      } else {
        let topLevelElement = selectionPosition.parent;

        while (topLevelElement.parent !== allowedParent) {
          topLevelElement = topLevelElement.parent!;
        }

        const insertionPosition = topLevelElement.isEmpty
          ? writer.createPositionBefore(topLevelElement)
          : writer.createPositionAfter(topLevelElement);

        writer.insert(infoBox, insertionPosition);

        if (topLevelElement.isEmpty) {
          writer.remove(topLevelElement);
        }
      }

      writer.setSelection(paragraph, 0);
    });
  }
}

function getActiveInfoBox(
  position: ReturnType<
    DocsInfoBoxCommand["editor"]["model"]["document"]["selection"]["getFirstPosition"]
  >,
): ModelElement | null {
  return position?.findAncestor("docsInfoBox") ?? null;
}
