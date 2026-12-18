import { describe, expect, it, vi } from "vitest";
import { applyServerError } from "./serverErrors";

const fields = ["name", "website"];

describe("applyServerError", () => {
  it("puts a field-named error beside that field", () => {
    const setError = vi.fn();
    expect(applyServerError("name: Too long", fields, setError)).toBeNull();
    expect(setError).toHaveBeenCalledWith("name", { type: "server", message: "Too long" });
  });

  it("returns an error naming a field the form doesn't have", () => {
    const setError = vi.fn();
    expect(applyServerError("stage: Not allowed", fields, setError)).toBe("stage: Not allowed");
    expect(setError).not.toHaveBeenCalled();
  });

  it("uses the guess to place an error that names no field", () => {
    const setError = vi.fn();
    const guess = (m: string) => (m.includes("already exists") ? "name" : null);
    expect(applyServerError("That name already exists.", fields, setError, guess)).toBeNull();
    expect(setError).toHaveBeenCalledWith("name", { type: "server", message: "That name already exists." });
  });

  it("returns a general error when the guess finds no field", () => {
    const setError = vi.fn();
    const guess = () => "industry";
    expect(applyServerError("Server is busy.", fields, setError, guess)).toBe("Server is busy.");
    expect(applyServerError("Server is busy.", fields, setError)).toBe("Server is busy.");
    expect(setError).not.toHaveBeenCalled();
  });
});
