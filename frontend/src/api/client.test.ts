import { describe, expect, it, vi } from "vitest";
import { apiError, json, mockApi } from "../test/api";
import { api, ApiError, fieldError } from "./client";

describe("api client", () => {
  it("returns the JSON body of a successful answer", async () => {
    mockApi({ "GET /organizations": [{ id: 1, name: "Acme" }] });
    await expect(api.get("/organizations")).resolves.toEqual([{ id: 1, name: "Acme" }]);
  });

  it("sends a body as JSON, and an empty object when a post has none", async () => {
    const { sent } = mockApi({ "POST /activities/1/done": { id: 1 }, "PUT /deals/2": { id: 2 } });
    await api.post("/activities/1/done");
    await api.put("/deals/2", { name: "Renewal" });
    expect(sent("POST", "/activities")[0].body).toEqual({});
    expect(sent("PUT", "/deals")[0].body).toEqual({ name: "Renewal" });
  });

  it("returns nothing for a 204 answer", async () => {
    mockApi({ "DELETE /deals/:id": undefined });
    await expect(api.delete("/deals/4")).resolves.toBeUndefined();
  });

  it("throws the API's detail message with the status", async () => {
    mockApi({ "GET /deals/:id": apiError(404, "That deal doesn't exist.") });
    const error = await api.get("/deals/9").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: "That deal doesn't exist." });
  });

  it("gives a general message when an error has no JSON body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Bad gateway", { status: 502 })),
    );
    await expect(api.get("/pipeline")).rejects.toMatchObject({
      status: 502,
      message: "Something went wrong (error 502).",
    });
  });

  it("gives a general message when an error body has no detail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ error: "nope" }, 500)),
    );
    await expect(api.get("/pipeline")).rejects.toThrow("Something went wrong (error 500).");
  });

  it("says the server can't be reached when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(api.get("/dashboard")).rejects.toMatchObject({
      status: 0,
      message: "Can't reach Accountable's server. Check that it's running, then try again.",
    });
  });
});

describe("fieldError", () => {
  it("splits a field-named message into the field and the message", () => {
    expect(fieldError("close_date: Choose a date")).toEqual({ field: "close_date", message: "Choose a date" });
  });

  it("returns null for a message that names no field", () => {
    expect(fieldError("An organization with that name already exists.")).toBeNull();
  });
});
