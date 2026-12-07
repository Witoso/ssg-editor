import { DecoupledEditor } from "ckeditor5";
import { commands } from "vitest/browser";
import { expect, test } from "vitest";

import { buildEditorConfig } from "@/components/editorConfig";

declare module "vitest/browser" {
  interface BrowserCommands {
    readDocsCorpus: () => Promise<{ path: string; content: string }[]>;
    writeDocsCorpusResult: (
      results: { path: string; before: string; after: string }[],
    ) => Promise<void>;
  }
}

type Finding = { path: string; problem: string };

// The bar is "nothing is lost": Markdown may be reformatted (entities
// decoded, escapes added, lists renumbered), but every word of the page and
// every docs construct must still be there after a save.
test("saving real docs pages loses no content", async () => {
  const files = await commands.readDocsCorpus();

  expect(
    files.length,
    "Set DOCS_CORPUS to a CKEditor 5 docs folder",
  ).toBeGreaterThan(0);

  const config = buildEditorConfig("ckeditor5-docs");
  const plugins = (config.plugins ?? []).filter(
    (plugin) => (plugin as { pluginName?: string }).pluginName !== "Autosave",
  );
  const findings: Finding[] = [];
  const unstable: string[] = [];
  const results: { path: string; before: string; after: string }[] = [];

  for (const file of files) {
    const element = document.createElement("div");

    document.body.appendChild(element);

    try {
      const editor = await DecoupledEditor.create({
        ...config,
        plugins,
        root: { element, initialData: file.content },
      });
      const saved = editor.getData();

      editor.setData(saved);

      if (editor.getData() !== saved) {
        unstable.push(file.path);
      }

      await editor.destroy();
      results.push({ path: file.path, before: file.content, after: saved });

      for (const problem of findLosses(file.content, saved)) {
        findings.push({ path: file.path, problem });
      }
    } catch (error) {
      findings.push({ path: file.path, problem: `crashed: ${String(error)}` });
    } finally {
      element.remove();
    }
  }

  await commands.writeDocsCorpusResult(results);

  if (unstable.length) {
    // A second save that still changes the page is a known upstream
    // Markdown issue (see the README); it is reported, not failed.
    console.warn(
      `${unstable.length} of ${files.length} pages change again on a second save:\n${unstable.join("\n")}`,
    );
  }

  expect(
    findings.map(({ path, problem }) => `${path}: ${problem}`),
    `${findings.length} problems in ${files.length} pages`,
  ).toEqual([]);
});

function findLosses(before: string, after: string): string[] {
  const problems: string[] = [];
  const lostWords = subtract(words(before), words(after));

  if (lostWords.length) {
    problems.push(`lost words: ${lostWords.slice(0, 10).join(", ")}`);
  }

  const lostConstructs = subtract(constructs(before), constructs(after));

  if (lostConstructs.length) {
    problems.push(`lost markup: ${lostConstructs.slice(0, 5).join(" | ")}`);
  }

  return problems;
}

function words(markdown: string): string[] {
  const text = decodeEntities(markdown)
    .replace(/(?:%[0-9a-f]{2})+/gi, decodeUrlEscapes)
    .replace(/<info-box type="([^"]*)">/g, "<info-box $1>")
    .replace(/\\(?=[^\s\w])/g, "")
    // Ordered lists are renumbered and these tags become Markdown syntax.
    .replace(/^[ \t]*\d+[.)][ \t]/gm, "")
    .replace(/<\/?(?:code|strong|b|em|i)>/g, " ");

  return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Docs directives and HTML tags, compared without whitespace and entities.
// Bold around a link label is written outside the directive, labels get
// Markdown escapes, and `<code>` becomes backticks: formatting, not loss.
function constructs(markdown: string): string[] {
  const normalize = (value: string) =>
    decodeEntities(value)
      .replace(/\*\*/g, "")
      .replace(/\\(?=[^\s\w])/g, "")
      .replace(/<code>(.*?)<\/code>/g, "`$1`")
      .replace(/\s+/g, " ")
      .trim();
  const directives = markdown.match(/\{@[a-z]+[^}]*\}/g) ?? [];
  const tags = markdown.match(/<\/?[a-z][a-z0-9:-]*(?=[\s/>])/gi) ?? [];

  return [...directives, ...tags.map((tag) => tag.toLowerCase())]
    .map(normalize)
    .filter((tag) => !/^<\/?(?:code|strong|b|em|i)$/.test(tag));
}

function decodeUrlEscapes(escapes: string): string {
  try {
    return decodeURIComponent(escapes);
  } catch {
    return escapes;
  }
}

function decodeEntities(text: string): string {
  const textarea = document.createElement("textarea");

  textarea.innerHTML = text;

  return textarea.value.replace(/ /g, " ");
}

function subtract(from: string[], what: string[]): string[] {
  const remaining = new Map<string, number>();

  for (const item of what) {
    remaining.set(item, (remaining.get(item) ?? 0) + 1);
  }

  return from.filter((item) => {
    const count = remaining.get(item) ?? 0;

    if (count) {
      remaining.set(item, count - 1);
      return false;
    }

    return true;
  });
}
