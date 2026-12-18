import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { apiError, mockApi } from "../test/api";
import { boardFor, deals, sampleRoutes } from "../test/fixtures";
import {
  keys,
  planMove,
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDeleteImpact,
  useDeleteRecord,
  useMarkDone,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  usePipeline,
  useSaveDeal,
} from "./hooks";
import type { Board, DealInput } from "./types";

const pilot: DealInput = {
  name: "Pilot",
  organization_id: null,
  contact_id: null,
  stage: "new",
  value: 5000,
  probability: 10,
  close_date: "2027-02-28",
};

function renderWithClient<T>(hook: () => T) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

const reads = (calls: { method: string; path: string }[], path: string) =>
  calls.filter((c) => c.method === "GET" && c.path === path).length;

describe("reading", () => {
  it("fetches each list and record from its own path", async () => {
    const { calls } = mockApi(sampleRoutes());
    const { result } = renderWithClient(() => [
      useOrganizations(),
      useOrganization(2),
      useContacts(),
      useContact(3),
      useDeals(),
      useDeal(1),
      usePipeline(),
      useDashboard(),
    ]);
    await waitFor(() => expect(result.current.every((q) => q.isSuccess)).toBe(true));
    expect(calls.map((c) => c.path).sort()).toEqual([
      "/contacts",
      "/contacts/3",
      "/dashboard",
      "/deals",
      "/deals/1",
      "/organizations",
      "/organizations/2",
      "/pipeline",
    ]);
    expect(result.current[1].data).toMatchObject({ name: "Northwind Health" });
  });
});

describe("saving", () => {
  it("adds with a POST, edits with a PUT, and refetches what's on screen", async () => {
    const { calls, sent } = mockApi({
      ...sampleRoutes(),
      "POST /deals": deals[0],
      "PUT /deals/:id": deals[0],
    });
    const { result } = renderWithClient(() => ({ list: useContacts(), save: useSaveDeal() }));
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.save.mutateAsync({ input: pilot }));
    await act(() => result.current.save.mutateAsync({ id: 1, input: { ...pilot, name: "Renamed" } }));

    expect(sent("POST", "/deals")[0].body).toEqual(pilot);
    expect(sent("PUT", "/deals/1")[0].body).toMatchObject({ name: "Renamed" });
    await waitFor(() => expect(reads(calls, "/contacts")).toBe(3));
  });

  it("marks a follow-up done and refetches", async () => {
    const { calls, sent } = mockApi({ ...sampleRoutes(), "POST /activities/:id/done": {} });
    const { result } = renderWithClient(() => ({ list: useContacts(), done: useMarkDone() }));
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.done.mutateAsync({ id: 2, done: true }));

    expect(sent("POST", "/activities/2/done")[0].body).toEqual({ done: true });
    await waitFor(() => expect(reads(calls, "/contacts")).toBe(2));
  });
});

describe("deleting", () => {
  it("refetches the lists but not the deleted record or its delete impact", async () => {
    const { calls, sent } = mockApi({
      ...sampleRoutes(),
      "GET /contacts/:id/delete-impact": { deals: 1, activities: 1 },
      "DELETE /contacts/:id": undefined,
    });
    const { result } = renderWithClient(() => ({
      list: useContacts(),
      other: useContact(2),
      deleted: useContact(1),
      impact: useDeleteImpact("contacts", 1),
      remove: useDeleteRecord("contacts"),
    }));
    await waitFor(() => expect(result.current.impact.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.deleted.isSuccess).toBe(true));

    await act(() => result.current.remove.mutateAsync(1));

    expect(sent("DELETE", "/contacts/1")).toHaveLength(1);
    await waitFor(() => expect(reads(calls, "/contacts")).toBe(2));
    await waitFor(() => expect(reads(calls, "/contacts/2")).toBe(2));
    expect(reads(calls, "/contacts/1")).toBe(1);
    expect(reads(calls, "/contacts/1/delete-impact")).toBe(1);
  });

  it("refetches every record after deleting an activity", async () => {
    const { calls } = mockApi({ ...sampleRoutes(), "DELETE /activities/:id": undefined });
    const { result } = renderWithClient(() => ({ deal: useDeal(1), remove: useDeleteRecord("activities") }));
    await waitFor(() => expect(result.current.deal.isSuccess).toBe(true));

    await act(() => result.current.remove.mutateAsync(1));

    await waitFor(() => expect(reads(calls, "/deals/1")).toBe(2));
  });

  it("doesn't ask about the delete impact until a record is chosen", () => {
    const { calls } = mockApi(sampleRoutes());
    const { result } = renderWithClient(() => useDeleteImpact("deals", null));
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toHaveLength(0);
  });
});

describe("moving a deal on the board", () => {
  const board = boardFor(deals);

  function movedBoard(): Board {
    return planMove(board, 1, "negotiation", 0).board;
  }

  it("plans a move with the new neighbours", () => {
    const plan = planMove(board, 1, "negotiation", 0);
    expect(plan.changed).toBe(true);
    expect(plan.aboveId).toBeNull();
    expect(plan.belowId).toBe(2);
    expect(plan.board.columns.find((c) => c.stage === "negotiation")!.count).toBe(2);
  });

  it("shows the move at once and sends it to the server", async () => {
    let reply: (value: unknown) => void = () => {};
    const { sent } = mockApi({
      "GET /pipeline": board,
      "POST /deals/:id/move": () => new Promise((resolve) => (reply = resolve)),
    });
    const onError = vi.fn();
    const { result, client } = renderWithClient(() => ({ board: usePipeline(), move: useMoveDeal(onError) }));
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));

    const moved = movedBoard();
    act(() => result.current.move.mutate({ dealId: 1, stage: "negotiation", aboveId: null, belowId: 2, board: moved }));

    await waitFor(() => expect(client.getQueryData(keys.pipeline)).toEqual(moved));
    expect(sent("POST", "/deals/1/move")[0].body).toEqual({ stage: "negotiation", above_id: null, below_id: 2 });
    reply(deals[0]);
    await waitFor(() => expect(result.current.move.isSuccess).toBe(true));
    expect(onError).not.toHaveBeenCalled();
  });

  it("puts the card back and reports the problem when the server refuses", async () => {
    mockApi({
      "GET /pipeline": board,
      "POST /deals/:id/move": apiError(409, "That deal was changed elsewhere."),
    });
    const onError = vi.fn();
    const { result, client } = renderWithClient(() => ({ board: usePipeline(), move: useMoveDeal(onError) }));
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));

    act(() =>
      result.current.move.mutate({ dealId: 1, stage: "negotiation", aboveId: null, belowId: 2, board: movedBoard() }),
    );

    await waitFor(() => expect(onError).toHaveBeenCalledWith("That deal was changed elsewhere."));
    expect(client.getQueryData(keys.pipeline)).toEqual(board);
  });

  it("reports a refused move even when no board was cached", async () => {
    mockApi({ "POST /deals/:id/move": apiError(404, "That deal was deleted.") });
    const onError = vi.fn();
    const { result, client } = renderWithClient(() => useMoveDeal(onError));

    act(() => result.current.mutate({ dealId: 9, stage: "won", aboveId: null, belowId: null }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith("That deal was deleted."));
    expect(client.getQueryData(keys.pipeline)).toBeUndefined();
  });
});
