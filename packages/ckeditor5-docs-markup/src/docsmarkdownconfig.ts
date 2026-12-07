/**
 * Configuration of the docs-markup features, set under the `docsMarkdown`
 * key of the editor configuration.
 */
export interface DocsMarkdownConfig {
  /**
   * Base URL prepended to `{@img}` paths so the editor can render the
   * images (for example `/__assets/`). The original docs path is kept in
   * the model and round-trips back to the directive. Defaults to `""`.
   */
  assetBaseUrl?: string;

  /**
   * Paired custom tags preserved as read-only source blocks. Defaults to
   * `code-switcher`, `snippet-footer`, and the `ck:*` components currently
   * used by the CKEditor 5 documentation.
   */
  rawBlocks?: string[];
}
