import { describe, expect, test } from "vitest";

import { getAllowedHostnames, isAllowedHost } from "./hosts";

const machine = {
  hostname: "Dev-Box",
  addresses: ["127.0.0.1", "192.168.1.207", "::1", "fe80::1c2b:3aff:fe4d:1"],
};

describe("isAllowedHost with the default loopback bind", () => {
  const allowed = getAllowedHostnames(undefined, machine);

  test.each([
    "localhost:4321",
    "LOCALHOST:4321",
    "127.0.0.1:4321",
    "[::1]:4321",
  ])("allows %s", (host) => {
    expect(isAllowedHost(host, allowed)).toBe(true);
  });

  test("rejects a foreign domain, as sent after DNS rebinding", () => {
    expect(isAllowedHost("rebind.attacker.example:4321", allowed)).toBe(false);
  });

  test("rejects the machine's LAN address when not explicitly exposed", () => {
    expect(isAllowedHost("192.168.1.207:4321", allowed)).toBe(false);
  });

  test.each([null, "", "evil.example@localhost", "localhost/evil", "a b"])(
    "rejects a missing or malformed Host header: %s",
    (host) => {
      expect(isAllowedHost(host, allowed)).toBe(false);
    },
  );
});

describe("isAllowedHost with an explicit bind host", () => {
  test("allows the configured hostname", () => {
    const allowed = getAllowedHostnames("editor.lan", machine);

    expect(isAllowedHost("editor.lan:4321", allowed)).toBe(true);
    expect(isAllowedHost("localhost:4321", allowed)).toBe(true);
    expect(isAllowedHost("other.lan:4321", allowed)).toBe(false);
  });

  test("allows a configured bare IPv6 address", () => {
    const allowed = getAllowedHostnames("fd00::5", machine);

    expect(isAllowedHost("[fd00::5]:4321", allowed)).toBe(true);
  });
});

describe("isAllowedHost when listening on every interface", () => {
  test.each(["0.0.0.0", "::"])(
    "with %s allows this machine's addresses and name only",
    (bindHost) => {
      const allowed = getAllowedHostnames(bindHost, machine);

      expect(isAllowedHost("192.168.1.207:4321", allowed)).toBe(true);
      expect(isAllowedHost("[fe80::1c2b:3aff:fe4d:1]:4321", allowed)).toBe(
        true,
      );
      expect(isAllowedHost("dev-box:4321", allowed)).toBe(true);
      expect(isAllowedHost("dev-box.local:4321", allowed)).toBe(true);
      expect(isAllowedHost("rebind.attacker.example:4321", allowed)).toBe(
        false,
      );
    },
  );
});

describe("isAllowedHost with allowedHosts from the config", () => {
  test("adds the configured names to any bind", () => {
    const allowed = getAllowedHostnames(undefined, machine, [
      "Editor.Example.com",
      "fd00::7",
    ]);

    expect(isAllowedHost("editor.example.com", allowed)).toBe(true);
    expect(isAllowedHost("editor.example.com:443", allowed)).toBe(true);
    expect(isAllowedHost("[fd00::7]:4321", allowed)).toBe(true);
    expect(isAllowedHost("localhost:4321", allowed)).toBe(true);
    expect(isAllowedHost("other.example.com", allowed)).toBe(false);
  });
});
