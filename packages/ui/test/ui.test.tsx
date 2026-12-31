import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import {
  Button,
  InputField,
  LevelUpSplash,
  Pill,
  Plate,
  ProgressBar,
  Sheet,
} from "../src/index.js";

describe("design system primitives", () => {
  it("Button supports variants, disabled state and keeps min 44px class hook", () => {
    render(
      <Button variant="secondary" disabled>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.className).toContain("m-button--secondary");
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("InputField wires error message via aria-describedby and aria-invalid", () => {
    render(<InputField label="Title" error="Title is required" />);
    const input = screen.getByLabelText("Title");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toBe("Title is required");
  });

  it("ProgressBar exposes clamped ARIA values", () => {
    render(<ProgressBar value={150} max={100} label="Level progress" />);
    const bar = screen.getByRole("progressbar", { name: "Level progress" });
    expect(bar.getAttribute("aria-valuenow")).toBe("100");
    expect(bar.getAttribute("aria-valuetext")).toBe("100%");
  });

  it("Pill and Plate pair colour with text", () => {
    render(
      <Plate tone="ink" heading="Today">
        <Pill tone="gold">4-day streak</Pill>
      </Plate>,
    );
    expect(screen.getByRole("heading", { name: "Today" })).toBeTruthy();
    expect(screen.getByText("4-day streak").className).toContain("m-pill-ui--gold");
  });

  it("Sheet traps focus, closes on Escape and restores focus to the opener", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      const openerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button ref={openerRef} onClick={() => setOpen(true)}>
            Open sheet
          </button>
          <Sheet open={open} title="Quick capture" onClose={() => setOpen(false)}>
            <input aria-label="Capture text" />
            <button>Save</button>
          </Sheet>
        </div>
      );
    }
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open sheet" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Quick capture" });
    expect(dialog).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Capture text")));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Quick capture" })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("LevelUpSplash is skippable with Escape and announces state text", () => {
    const onDismiss = vi.fn();
    render(
      <LevelUpSplash open level={3} rankTitle="Explorer" totalXp={250} onDismiss={onDismiss} />,
    );
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
    expect(screen.getByText("Explorer")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
