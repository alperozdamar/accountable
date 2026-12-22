import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AddedByInline, AddedByRow } from "./AddedBy";

describe("AddedByRow", () => {
  it("shows the email and the date", () => {
    render(
      <dl>
        <AddedByRow email="sam@example.com" createdAt="2026-03-04T10:00:00" />
      </dl>,
    );
    expect(screen.getByText("Added by")).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    expect(screen.getByText("Mar 4, 2026")).toBeInTheDocument();
  });

  it("says Sample data when no user added it", () => {
    render(
      <dl>
        <AddedByRow email={null} createdAt="2026-03-04T10:00:00" />
      </dl>,
    );
    expect(screen.getByText("Sample data")).toBeInTheDocument();
  });
});

describe("AddedByInline", () => {
  it("shows the email, or Sample data without one", () => {
    const { rerender } = render(<AddedByInline email="sam@example.com" />);
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    rerender(<AddedByInline email={null} />);
    expect(screen.getByText("Sample data")).toBeInTheDocument();
  });
});
