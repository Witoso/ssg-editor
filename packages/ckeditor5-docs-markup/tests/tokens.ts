import { TokenMap } from "../src/tokens.js";

describe("TokenMap", () => {
  it("issues alphanumeric-only tokens", () => {
    const tokens = new TokenMap();

    expect(tokens.next("{@link a}")).toMatch(/^[A-Za-z0-9]+$/);
  });

  it("issues unique tokens per call", () => {
    const tokens = new TokenMap();

    expect(tokens.next("a")).not.toBe(tokens.next("a"));
  });

  it("issues distinct tokens across instances", () => {
    expect(new TokenMap().next("a")).not.toBe(new TokenMap().next("a"));
  });

  it("expands tokens back to their stored text", () => {
    const tokens = new TokenMap();
    const token = tokens.next("{@link features/x Custom label}");

    expect(tokens.expand(`before ${token} after`)).toBe(
      "before {@link features/x Custom label} after",
    );
  });

  it("expands multiple tokens, including multi-line replacements", () => {
    const tokens = new TokenMap();
    const first = tokens.next("<info-box warning>");
    const second = tokens.next("</info-box>");

    expect(tokens.expand(`${first}\n\ncontent\n\n${second}`)).toBe(
      "<info-box warning>\n\ncontent\n\n</info-box>",
    );
  });

  it("expands every occurrence of a token", () => {
    const tokens = new TokenMap();
    const token = tokens.next("{@x}");

    expect(tokens.expand(`${token} ${token}`)).toBe("{@x} {@x}");
  });

  it("leaves text without tokens untouched", () => {
    const tokens = new TokenMap();

    tokens.next("{@link a}");

    expect(tokens.expand("plain text")).toBe("plain text");
  });

  it("formats container contents using the docs tab convention", () => {
    const tokens = new TokenMap();
    const pair = tokens.nextContainer("<info-box warning>", "</info-box>");

    expect(
      tokens.expand(
        `${pair.openToken}\n\nFirst.\n\nSecond.\n\n${pair.closeToken}`,
      ),
    ).toBe("<info-box warning>\n\tFirst.\n\n\tSecond.\n</info-box>");
  });

  it("formats nested containers inside-out", () => {
    const tokens = new TokenMap();
    const inner = tokens.nextContainer("<info-box warning>", "</info-box>");
    const outer = tokens.nextContainer("<info-box>", "</info-box>");

    expect(
      tokens.expand(
        `${outer.openToken}\n\nOuter.\n\n${inner.openToken}\n\nInner.\n\n${inner.closeToken}\n\n${outer.closeToken}`,
      ),
    ).toBe(
      "<info-box>\n\tOuter.\n\n\t<info-box warning>\n\t\tInner.\n\t</info-box>\n</info-box>",
    );
  });
});
