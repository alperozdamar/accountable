import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { THEME_KEY } from "../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("ThemeToggle", () => {
  it("offers dark mode while the app is light", () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeInTheDocument();
  });

  it("switches to dark, then back to light", async () => {
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole("button", { name: "Dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");

    await userEvent.click(screen.getByRole("button", { name: "Light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeInTheDocument();
  });

  it("starts as Light mode when the page is already dark", () => {
    document.documentElement.dataset.theme = "dark";
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Light mode" })).toBeInTheDocument();
  });

  it.each([["{Enter}"], [" "]])("works from the keyboard with %j", async (key) => {
    render(<ThemeToggle />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Dark mode" })).toHaveFocus();
    await userEvent.keyboard(key);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
