import {
  addListToDropdown,
  Collection,
  createDropdown,
  IconInfo,
  Plugin,
  UIModel,
  type ListDropdownItemDefinition,
  type ViewDocumentFragment,
  type ViewElement,
  type ViewItem,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsInfoBoxCommand from "./docsinfoboxcommand.js";
import DocsMarkdown from "./docsmarkdown.js";
import type { TokenMap } from "./tokens.js";
import { collectElements } from "./utils.js";

import "../theme/docsinfobox.css";

const INFO_BOX_TYPES = [
  { label: "Info box", value: "" },
  { label: "Info", value: "info" },
  { label: "Warning", value: "warning" },
  { label: "Error", value: "error" },
] as const;

/** Editable `<info-box>` containers from the CKEditor documentation dialect. */
export default class DocsInfoBox extends Plugin {
  public static get pluginName() {
    return "DocsInfoBox" as const;
  }

  public static get requires() {
    return [DocsMarkdown] as const;
  }

  public init(): void {
    this._defineSchema();
    this._defineConversion();
    this._defineUI();

    const docsMarkdown = this.editor.plugins.get(DocsMarkdown);

    docsMarkdown.registerContainer("info-box");
    docsMarkdown.registerViewReducer(reduceDocsInfoBoxes);
    this.editor.commands.add(
      "docsInfoBox",
      new DocsInfoBoxCommand(this.editor),
    );
  }

  private _defineSchema(): void {
    this.editor.model.schema.register("docsInfoBox", {
      allowWhere: "$block",
      allowContentOf: "$root",
      allowAttributes: ["docsInfoBoxType"],
      // List attributes, so an info box can sit inside a list item.
      allowAttributesOf: "$container",
      isLimit: true,
    });
  }

  private _defineConversion(): void {
    const conversion = this.editor.conversion;

    conversion.for("upcast").elementToElement({
      view: "info-box",
      model: "docsInfoBox",
    });
    conversion.for("upcast").attributeToAttribute({
      view: { name: "info-box", key: "data-type" },
      model: "docsInfoBoxType",
    });

    conversion.for("dataDowncast").elementToElement({
      model: "docsInfoBox",
      view: "info-box",
    });
    conversion.for("dataDowncast").attributeToAttribute({
      model: "docsInfoBoxType",
      view: "data-type",
    });

    conversion.for("editingDowncast").elementToElement({
      model: "docsInfoBox",
      view: (_modelElement, { writer }) =>
        writer.createContainerElement("div", {
          class: "ck-docs-info-box",
        }),
    });
    conversion.for("editingDowncast").attributeToAttribute({
      model: "docsInfoBoxType",
      view: "data-type",
    });
  }

  private _defineUI(): void {
    const editor = this.editor;

    editor.ui.componentFactory.add("docsInfoBox", (locale) => {
      const command = editor.commands.get("docsInfoBox")!;
      const dropdown = createDropdown(locale);
      const items = new Collection<ListDropdownItemDefinition>();

      dropdown.buttonView.set({
        label: editor.t("Info box"),
        icon: IconInfo,
        tooltip: true,
      });
      dropdown.bind("isEnabled").to(command, "isEnabled");

      for (const option of INFO_BOX_TYPES) {
        items.add({
          type: "button",
          model: new UIModel({
            label: editor.t(option.label),
            withText: true,
            docsInfoBoxType: option.value,
          }),
        });
      }

      addListToDropdown(dropdown, items);
      this.listenTo(dropdown, "execute", (eventInfo) => {
        const source = eventInfo.source as unknown as {
          docsInfoBoxType?: string;
        };

        editor.execute("docsInfoBox", source.docsInfoBoxType ?? "");
        editor.editing.view.focus();
      });

      return dropdown;
    });
  }
}

function reduceDocsInfoBoxes(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  const infoBoxes = collectElements(fragment, (item) =>
    item.is("element", "info-box"),
  ).reverse();

  for (const infoBox of infoBoxes) {
    const parent = infoBox.parent;
    const index = infoBox.index;

    if (!parent || index === null) {
      continue;
    }

    const type = String(infoBox.getAttribute("data-type") ?? "");
    const pair = tokens.nextContainer(
      `<info-box${type ? ` ${type}` : ""}>`,
      "</info-box>",
    );
    const children = writer.removeChildren(
      0,
      infoBox.childCount,
      infoBox,
    ) as ViewItem[];
    const open = tokenParagraph(writer, pair.openToken);
    const close = tokenParagraph(writer, pair.closeToken);

    writer.remove(infoBox);
    writer.insertChild(index, [open, ...children, close], parent);
  }
}

function tokenParagraph(writer: ViewUpcastWriter, token: string): ViewElement {
  return writer.createElement("p", {}, [writer.createText(token)]);
}
