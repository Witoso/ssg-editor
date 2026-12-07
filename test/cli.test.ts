import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";

const cliPath = fileURLToPath(new URL("../bin/ssge.js", import.meta.url));

let child: ChildProcessWithoutNullStreams | undefined;
let tempDir: string | undefined;

afterEach(async () => {
  if (child && child.exitCode === null) {
    child.kill("SIGKILL");
  }
  child = undefined;

  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

test("serves the parent folder and prints a URL opening the file when given a Markdown file", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  await writeFile(join(tempDir, "hello.md"), "# Hello\n");
  const port = await getFreePort();

  child = runCli([join(tempDir, "hello.md"), "--port", String(port)]);
  const stdout = await waitForOutput(child, "is running at");

  expect(stdout).toContain(`Starting SSG Editor for folder: ${tempDir}\n`);
  expect(stdout).toContain(
    `SSG Editor is running at http://localhost:${port}/hello.md`,
  );
});

test("URL-encodes the file name in the printed URL", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  await writeFile(join(tempDir, "my post.md"), "# Hello\n");
  const port = await getFreePort();

  child = runCli([join(tempDir, "my post.md"), "--port", String(port)]);
  const stdout = await waitForOutput(child, "is running at");

  expect(stdout).toContain(
    `SSG Editor is running at http://localhost:${port}/my%20post.md`,
  );
});

test("serves the nearest folder with a .sserc.js and opens the file by its path from there", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  const docsPath = join(tempDir, "docs");
  await mkdir(join(docsPath, "features", "deep dive"), { recursive: true });
  await writeFile(
    join(docsPath, ".sserc.js"),
    'export default { mode: "ckeditor5-docs" };\n',
  );
  await writeFile(
    join(docsPath, "features", "deep dive", "link.md"),
    "# Link\n",
  );
  const port = await getFreePort();

  child = runCli([
    join(docsPath, "features", "deep dive", "link.md"),
    "--port",
    String(port),
  ]);
  const stdout = await waitForOutput(child, "is running at");

  expect(stdout).toContain(`Starting SSG Editor for folder: ${docsPath}\n`);
  expect(stdout).toContain("Editor mode: ckeditor5-docs\n");
  expect(stdout).toContain(`Using config: ${join(docsPath, ".sserc.js")}\n`);
  expect(stdout).toContain(
    `SSG Editor is running at http://localhost:${port}/features/deep%20dive/link.md`,
  );
});

test("does not look for a .sserc.js above the repository root", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  const repoPath = join(tempDir, "repo");
  await writeFile(join(tempDir, ".sserc.js"), "export default {};\n");
  await mkdir(join(repoPath, ".git"), { recursive: true });
  await mkdir(join(repoPath, "posts"));
  await writeFile(join(repoPath, "posts", "hello.md"), "# Hello\n");
  const port = await getFreePort();

  child = runCli([join(repoPath, "posts", "hello.md"), "--port", String(port)]);
  const stdout = await waitForOutput(child, "is running at");

  expect(stdout).toContain(
    `Starting SSG Editor for folder: ${join(repoPath, "posts")}\n`,
  );
  expect(stdout).not.toContain("Using config:");
  expect(stdout).toContain(
    `SSG Editor is running at http://localhost:${port}/hello.md`,
  );
});

test("rejects a file that is not Markdown", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  await writeFile(join(tempDir, "notes.txt"), "plain text\n");
  const port = await getFreePort();

  child = runCli([join(tempDir, "notes.txt"), "--port", String(port)]);
  const { code, stderr } = await waitForExit(child);

  expect(code).toBe(1);
  expect(stderr).toContain("not a Markdown file");
});

test("prints the root URL when given a folder", async () => {
  tempDir = await mkdtemp(join(tmpdir(), "ssge-cli-"));
  await writeFile(join(tempDir, "hello.md"), "# Hello\n");
  const port = await getFreePort();

  child = runCli([tempDir, "--port", String(port)]);
  const stdout = await waitForOutput(child, "is running at");

  expect(stdout).toContain(`Starting SSG Editor for folder: ${tempDir}\n`);
  expect(stdout).toContain(
    `SSG Editor is running at http://localhost:${port}\n`,
  );
});

function runCli(args: string[]): ChildProcessWithoutNullStreams {
  return spawn(process.execPath, [cliPath, ...args], {
    env: { ...process.env, PORT: undefined, HOST: undefined },
  });
}

// Collects stdout until `marker` appears, then kills the process so the test
// never waits on the spawned server.
function waitForOutput(
  cli: ChildProcessWithoutNullStreams,
  marker: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";

    cli.stdout.setEncoding("utf8");
    cli.stderr.setEncoding("utf8");

    cli.stdout.on("data", (chunk: string) => {
      stdout += chunk;

      if (stdout.includes(marker)) {
        cli.kill("SIGKILL");
        resolve(stdout);
      }
    });
    cli.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });

    cli.on("close", () => {
      reject(
        new Error(
          `CLI exited before printing "${marker}".\nstdout: ${stdout}\nstderr: ${stderr}`,
        ),
      );
    });
    cli.on("error", reject);
  });
}

function waitForExit(
  cli: ChildProcessWithoutNullStreams,
): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    let stderr = "";

    cli.stderr.setEncoding("utf8");
    cli.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });

    cli.on("close", (code) => resolve({ code, stderr }));
    cli.on("error", reject);
  });
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", reject);
    server.listen(0, "localhost", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}
