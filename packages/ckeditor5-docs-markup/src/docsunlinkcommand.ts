import { Command, findAttributeRange } from "ckeditor5";
import { DOCS_LINK_ATTRIBUTE } from "./docslinkediting.js";

/**
 * Removes the `docsLinkTarget` attribute from the selection, or from the
 * whole link the caret rests in — the label text stays.
 */
export default class DocsUnlinkCommand extends Command {
  public override refresh(): void {
    const selection = this.editor.model.document.selection;

    this.isEnabled = selection.hasAttribute(DOCS_LINK_ATTRIBUTE);
  }

  public override execute(): void {
    const model = this.editor.model;
    const selection = model.document.selection;

    model.change((writer) => {
      const ranges = selection.isCollapsed
        ? [
            findAttributeRange(
              selection.getFirstPosition()!,
              DOCS_LINK_ATTRIBUTE,
              selection.getAttribute(DOCS_LINK_ATTRIBUTE) as string,
              model,
            ),
          ]
        : model.schema.getValidRanges(
            selection.getRanges(),
            DOCS_LINK_ATTRIBUTE,
          );

      for (const range of ranges) {
        writer.removeAttribute(DOCS_LINK_ATTRIBUTE, range);
      }
    });
  }
}
