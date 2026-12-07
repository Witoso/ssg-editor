import os from "os";

// Guards against DNS rebinding: a web page can point its own domain at
// 127.0.0.1 and then talk to the editor "same-origin", which Astro's origin
// check can't tell apart from the real UI. The browser still sends the
// attacker's domain in the Host header, so only accept names we serve on.

const LOOPBACK_HOSTNAMES = ["localhost", "127.0.0.1", "[::1]"];
const WILDCARD_BIND_HOSTS = new Set(["0.0.0.0", "::", "[::]"]);

// A hostname or bracketed IPv6 literal, optionally with a port. Rejects
// userinfo ("a@b"), paths and whitespace before the URL parser can
// reinterpret them.
const HOST_HEADER = /^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i;

type Machine = {
  hostname: string;
  addresses: string[];
};

export function getAllowedHostnames(
  bindHost: string | undefined = process.env.HOST,
  machine: Machine = getMachine(),
  extraHosts: string[] = [],
): Set<string> {
  const allowed = new Set(LOOPBACK_HOSTNAMES);

  // `allowedHosts` in .sserc.js, e.g. a reverse proxy's own domain.
  for (const host of extraHosts) {
    addHostname(allowed, host);
  }

  if (!bindHost) {
    return allowed;
  }

  if (!WILDCARD_BIND_HOSTS.has(bindHost)) {
    addHostname(allowed, bindHost);
    return allowed;
  }

  // Listening on every interface is the explicit opt-in to LAN access
  // (`--host 0.0.0.0`): accept this machine's own addresses and name,
  // which is how other devices reach it, and still nothing else.
  for (const address of machine.addresses) {
    addHostname(allowed, address);
  }

  const name = machine.hostname.toLowerCase();
  addHostname(allowed, name);
  addHostname(allowed, name.endsWith(".local") ? name : `${name}.local`);

  return allowed;
}

export function isAllowedHost(
  hostHeader: string | null,
  allowed: Set<string>,
): boolean {
  if (!hostHeader || !HOST_HEADER.test(hostHeader)) {
    return false;
  }

  const hostname = toHostname(hostHeader);
  return hostname !== null && allowed.has(hostname);
}

function addHostname(allowed: Set<string>, host: string): void {
  // Bare IPv6 addresses (from config or os.networkInterfaces) need brackets
  // to parse and to match the form browsers send.
  const hostname = toHostname(
    host.includes(":") && !host.startsWith("[") ? `[${host}]` : host,
  );

  if (hostname) {
    allowed.add(hostname);
  }
}

// Normalizes the way a browser does: lowercases names, drops the port and
// canonicalizes IPv6 literals.
function toHostname(host: string): string | null {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return null;
  }
}

function getMachine(): Machine {
  return {
    hostname: os.hostname(),
    addresses: Object.values(os.networkInterfaces())
      .flat()
      .flatMap((info) => (info ? [info.address] : [])),
  };
}
