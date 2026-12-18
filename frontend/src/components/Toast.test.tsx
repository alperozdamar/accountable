import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "./Toast";

function Notifier() {
  const notify = useToast();
  return (
    <>
      <button type="button" onClick={() => notify("Deal saved")}>
        Save
      </button>
      <button type="button" onClick={() => notify("The move couldn't be saved.", "error")}>
        Fail
      </button>
    </>
  );
}

function renderNotifier() {
  render(
    <ToastProvider>
      <Notifier />
    </ToastProvider>,
  );
}

describe("ToastProvider", () => {
  afterEach(() => vi.useRealTimers());

  it("shows a message until it is dismissed", async () => {
    const user = userEvent.setup();
    renderNotifier();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("status")).toHaveTextContent("Deal saved");
    await user.click(screen.getByRole("button", { name: "Dismiss message" }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("hides a message after four seconds", () => {
    vi.useFakeTimers();
    renderNotifier();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    act(() => vi.advanceTimersByTime(3900));
    expect(screen.getByRole("status")).toHaveTextContent("Deal saved");
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("keeps an error up for eight seconds", () => {
    vi.useFakeTimers();
    renderNotifier();
    fireEvent.click(screen.getByRole("button", { name: "Fail" }));
    act(() => vi.advanceTimersByTime(7900));
    expect(screen.getByRole("status")).toHaveTextContent("The move couldn't be saved.");
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("does nothing outside a provider", async () => {
    const user = userEvent.setup();
    render(<Notifier />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
