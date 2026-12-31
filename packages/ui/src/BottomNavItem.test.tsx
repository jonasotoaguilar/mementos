import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BottomNavItem } from "./BottomNavItem";

const Icon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M4 3.5h7V21H4zM13 3.5h7V21h-7z" />
  </svg>
);

describe("BottomNavItem", () => {
  it("renders a link with a visible label in every state", () => {
    render(<BottomNavItem label="Study" icon={<Icon />} href="/study" />);
    const link = screen.getByRole("link", { name: "Study" });
    expect(link.getAttribute("href")).toBe("/study");
    expect(link.getAttribute("aria-current")).toBeNull();
    expect(link.className).toBe("mementos-nav-item");
    expect(link.querySelector(".mementos-nav-item__label")?.textContent).toBe("Study");
    expect(link.querySelector(".mementos-nav-item__icon svg")).not.toBeNull();
  });

  it("marks the current view with aria-current", () => {
    render(<BottomNavItem label="Study" icon={<Icon />} href="/study" active />);
    expect(screen.getByRole("link", { name: "Study" }).getAttribute("aria-current")).toBe("page");
  });

  it("keeps the label visible when focused (only the icon circle rises)", () => {
    render(<BottomNavItem label="Study" icon={<Icon />} href="/study" focused />);
    const link = screen.getByRole("link", { name: "Study" });
    expect(link.classList.contains("is-focus")).toBe(true);
    const label = link.querySelector(".mementos-nav-item__label");
    expect(label?.textContent).toBe("Study");
    // label must not be visually hidden by the component (contrast rule)
    expect((label as HTMLElement).style.display).not.toBe("none");
  });

  it("renders a button for non-navigation items and handles selection", async () => {
    const onSelect = vi.fn();
    render(<BottomNavItem label="Menu" icon={<Icon />} onSelect={onSelect} />);
    const button = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("shows a count badge for Inbox and supports an accessible name override", () => {
    render(
      <BottomNavItem
        label="Inbox"
        icon={<Icon />}
        href="/inbox"
        badge={3}
        ariaLabel="Inbox, 3 captures"
      />,
    );
    const link = screen.getByRole("link", { name: "Inbox, 3 captures" });
    const badge = link.querySelector(".mementos-nav-item__badge");
    expect(badge?.textContent).toBe("3");
    expect(badge?.getAttribute("aria-hidden")).toBe("true");
  });
});
