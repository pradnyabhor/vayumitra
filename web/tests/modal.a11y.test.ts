import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, fireEvent } from "@testing-library/react";
import { AskVayuSheet } from "../src/components/AskVayuSheet.js";
import { OutboxInspectorModal } from "../src/components/OutboxInspectorModal.js";
import { CalculationDrawer } from "../src/features/impact/CalculationDrawer.js";

describe("Modal Accessibility Requirements (§10)", () => {
  it("enforces role=dialog, aria-modal, aria-labelledby, 44px close target, and Escape dismissal on AskVayuSheet", () => {
    const onClose = vi.fn();
    const { container } = render(React.createElement(AskVayuSheet, { isOpen: true, onClose }));

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-modal")).toBe("true");

    const labelId = dialog?.getAttribute("aria-labelledby");
    expect(labelId).toBe("ask-vayumitra-title");
    expect(document.getElementById(labelId!)?.textContent).toContain("Ask Vayu");

    const closeBtn = container.querySelector('button[aria-label="Close Ask Vayu assistant"]');
    expect(closeBtn).not.toBeNull();
    expect(closeBtn?.className).toContain("min-w-[44px]");
    expect(closeBtn?.className).toContain("min-h-[44px]");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("enforces Escape dismissal and ARIA attributes on OutboxInspectorModal and CalculationDrawer", () => {
    const onCloseInspector = vi.fn();
    const { container: inspContainer } = render(
      React.createElement(OutboxInspectorModal, { isOpen: true, onClose: onCloseInspector }),
    );
    expect(inspContainer.querySelector('[role="dialog"]')?.getAttribute("aria-modal")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCloseInspector).toHaveBeenCalledTimes(1);

    const onCloseDrawer = vi.fn();
    const { container: drawerContainer } = render(
      React.createElement(CalculationDrawer, {
        isOpen: true,
        onClose: onCloseDrawer,
        impactData: null,
      }),
    );
    expect(drawerContainer.querySelector('[role="dialog"]')?.getAttribute("aria-modal")).toBe(
      "true",
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCloseDrawer).toHaveBeenCalledTimes(1);
  });
});
