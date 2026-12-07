import { useEffect } from "react";

import "@shoelace-style/shoelace/dist/components/alert/alert.js";
import "@shoelace-style/shoelace/dist/components/icon/icon.js";
import type SlAlertElement from "@shoelace-style/shoelace/dist/components/alert/alert.js";

import AlertIcon from "pixelarticons/svg/square-alert.svg?url";
import CheckIcon from "pixelarticons/svg/check.svg?url";

import { getFlashMessage } from "./flashMessage";

interface AlertProps {
  error?: string;
  success?: string;
  filename?: string;
}

// Shows the flash message as a Shoelace toast. The alert is built outside
// React on purpose: toast() moves it into Shoelace's own stack under <body>,
// and a node React rendered there made unmounting (navigating away) throw
// removeChild errors. Shoelace removes the alert itself once it hides.
export function Alert({ error, success, filename }: AlertProps) {
  useEffect(() => {
    const message = getFlashMessage({ error, success, filename });

    if (!message) {
      return;
    }

    const alert = document.createElement("sl-alert") as SlAlertElement;
    alert.variant = error ? "danger" : "success";
    alert.duration = 4000;
    alert.closable = true;

    const icon = document.createElement("sl-icon");
    icon.slot = "icon";
    icon.src = error ? AlertIcon : CheckIcon;

    // textContent, not markup: the message can include a user-typed filename.
    const text = document.createElement("strong");
    text.textContent = message;

    alert.append(icon, text);
    document.body.append(alert);
    void alert.toast();
  }, [error, success, filename]);

  return null;
}
