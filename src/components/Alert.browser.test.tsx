import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";

import { Alert } from "./Alert";

afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll("sl-alert").forEach((alert) => {
    alert.remove();
  });
});

const toastText = () =>
  document.querySelector(".sl-toast-stack sl-alert")?.textContent ?? "";

test("shows the flash message as a toast", async () => {
  await render(<Alert success="created" />);

  await expect.poll(toastText).toContain("File created successfully.");
});

// Shoelace's toast() moves the alert into its own stack under <body>. When
// React owned that node, unmounting (navigating away) threw removeChild
// errors.
test("unmounts cleanly after the toast is shown", async () => {
  const consoleError = vi.spyOn(console, "error");
  const windowErrors: unknown[] = [];
  const onError = (event: ErrorEvent) => windowErrors.push(event.error);
  window.addEventListener("error", onError);

  const screen = await render(<Alert error="file_exists" filename="a.md" />);
  await expect.poll(toastText).toContain('File "a.md" already exists.');

  await screen.unmount();
  window.removeEventListener("error", onError);

  expect(windowErrors).toEqual([]);
  expect(consoleError).not.toHaveBeenCalled();
});

test("renders the filename as text, not markup", async () => {
  await render(<Alert error="file_exists" filename="<img src=x>.md" />);

  await expect.poll(toastText).toContain('"<img src=x>.md"');
  expect(document.querySelector(".sl-toast-stack img")).toBeNull();
});
