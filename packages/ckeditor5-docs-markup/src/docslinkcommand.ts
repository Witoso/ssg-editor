import { Command, findAttributeRange } from "ckeditor5";
import { DOCS_LINK_ATTRIBUTE } from "./docslinkediting.js";

/**
 * Applies the `docsLinkTarget` attribute: to the selected text, to the whole
 * link the caret rests in, or — at a plain collapsed selection — by
 * inserting the target itself as the link text.
 */
export default class DocsLinkCommand extends Command {
  declare public value: string | null;

  public override refresh(): void {
    const model = this.editor.model;
    const selection = model.document.selection;

    this.value =
      (selection.getAttribute(DOCS_LINK_ATTRIBUTE) as string | undefined) ??
      null;
    this.isEnabled = model.schema.checkAttributeInSelection(
      selection,
      DOCS_LINK_ATTRIBUTE,
    );
  }

  public override execute(target: string): void {
    const model = this.editor.model;
    const selection = model.document.selection;

    model.change((writer) => {
      if (selection.isCollapsed) {
        const position = selection.getFirstPosition()!;

        if (this.value !== null) {
          const linkRange = findAttributeRange(
            position,
            DOCS_LINK_ATTRIBUTE,
            this.value,
            model,
          );

          writer.setAttribute(DOCS_LINK_ATTRIBUTE, target, linkRange);
        } else {
          model.insertContent(
            writer.createText(target, { [DOCS_LINK_ATTRIBUTE]: target }),
            position,
          );
        }

        return;
      }

      const ranges = model.schema.getValidRanges(
        selection.getRanges(),
        DOCS_LINK_ATTRIBUTE,
      );

      for (const range of ranges) {
        writer.setAttribute(DOCS_LINK_ATTRIBUTE, target, range);
      }
    });
  }
}
