import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { setDeviceDark } from "../test/colorScheme";
import { renderWithProviders } from "../test/render";
import { fakeSupabase } from "../test/supabase";
import { THEME_KEY } from "../lib/theme";
import { UserMenu } from "./UserMenu";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function setup() {
  const { user } = renderWithProviders(<UserMenu />);
  const button = screen.getByRole("button", { name: "User menu" });
  return { user, button };
}

describe("UserMenu", () => {
  it("shows the person's initials on the button", () => {
    const { button } = setup();
    expect(button).toHaveTextContent("AN");
  });

  it("opens with the email, the three themes and Sign out", async () => {
    const { user, button } = setup();
    await user.click(button);
    const menu = screen.getByRole("menu");
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    expect(
      within(menu)
        .getAllByRole("menuitemradio")
        .map((r) => r.textContent),
    ).toEqual(["Light", "Dark", "System"]);
    expect(within(menu).getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("marks Light as the current theme by default", async () => {
    const { user, button } = setup();
    await user.click(button);
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "false");
  });

  it("marks the stored choice as current", async () => {
    localStorage.setItem(THEME_KEY, "system");
    const { user, button } = setup();
    await user.click(button);
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
  });

  it("applies a theme at once and keeps it in storage", async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
  });

  it("uses the device's setting for System", async () => {
    setDeviceDark(true);
    const { user, button } = setup();
    await user.click(button);
    await user.click(screen.getByRole("menuitemradio", { name: "System" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("system");
  });

  it("puts focus on the first item when it opens", async () => {
    const { user, button } = setup();
    await user.click(button);
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
  });

  it("moves between items with the arrow keys, wrapping around", async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
  });

  it("opens from the keyboard and closes on Escape, returning focus to the button", async () => {
    const { user, button } = setup();
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("closes when a press lands elsewhere", async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes when focus leaves with Tab", async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.tab();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("signs out and keeps the stored theme", async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(fakeSupabase.auth.signOut).toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });
});
