import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, mockApi } from "../test/api";
import { activities, activity } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { ActivityFormPanel } from "./ActivityForm";

const call = activities[0];

function openForm(props: Partial<Parameters<typeof ActivityFormPanel>[0]> = {}) {
  const onClose = vi.fn();
  const view = renderWithProviders(<ActivityFormPanel open onClose={onClose} {...props} />);
  return { ...view, onClose };
}

describe("ActivityFormPanel", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 17, 9, 45));
  });
  afterEach(() => vi.useRealTimers());

  it("starts a new activity as a call, happening now, for the record it was logged on", () => {
    mockApi({});
    openForm({ link: { contact_id: 1, label: "Rachel Kim" } });
    expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
    expect(screen.getByText("For Rachel Kim")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
    expect(screen.getByLabelText("When it happened")).toHaveValue("2026-12-17T09:45");
    expect(screen.queryByLabelText("Follow-up done")).not.toBeInTheDocument();
  });

  it("asks for a description before saving", async () => {
    const { sent } = mockApi({});
    const { user } = openForm();
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Describe what happened")).toBeInTheDocument();
    expect(sent("POST", "/activities")).toHaveLength(0);
  });

  it("logs a new activity linked to the record it was opened from", async () => {
    const { sent } = mockApi({ "POST /activities": activity({ id: 9, description: "Sent the contract" }) });
    const { user, onClose } = openForm({ link: { deal_id: 2, label: "Quality dashboards" } });
    await user.click(screen.getByRole("radio", { name: "Email" }));
    await user.type(screen.getByLabelText("Description"), "Sent the contract");
    await user.type(screen.getByLabelText("Follow-up date (optional)"), "2027-01-10");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("POST", "/activities")[0].body).toEqual({
      type: "email",
      description: "Sent the contract",
      occurred_at: "2026-12-17T09:45:00",
      contact_id: null,
      deal_id: 2,
      follow_up_date: "2027-01-10",
      follow_up_done: false,
    });
  });

  it("logs an activity with no links when opened from nowhere", async () => {
    const { sent } = mockApi({ "POST /activities": activity({ id: 9, description: "Idea" }) });
    const { user, onClose } = openForm();
    await user.click(screen.getByRole("radio", { name: "Note" }));
    await user.type(screen.getByLabelText("Description"), "Idea");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("POST", "/activities")[0].body).toMatchObject({ type: "note", contact_id: null, deal_id: null });
  });

  it("edits an activity, keeping its own links rather than the record it was opened from", async () => {
    const { sent } = mockApi({ "PUT /activities/:id": (body: object) => ({ ...call, ...body }) });
    const { user, onClose } = openForm({ activity: call, link: { contact_id: 3, label: "Grace Liu" } });
    expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
    expect(screen.queryByText("For Grace Liu")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Walked through the proposal");
    expect(screen.getByLabelText("When it happened")).toHaveValue("2026-12-10T10:30");

    await user.click(screen.getByRole("checkbox", { name: "Follow-up done" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/activities/1")[0].body).toEqual({
      type: "call",
      description: "Walked through the proposal",
      occurred_at: "2026-12-10T10:30:00",
      contact_id: 1,
      deal_id: 1,
      follow_up_date: "2026-12-01",
      follow_up_done: true,
    });
  });

  it("clearing the follow-up date hides Follow-up done and saves it as not done", async () => {
    const done = { ...call, follow_up_done: true };
    const { sent } = mockApi({ "PUT /activities/:id": (body: object) => ({ ...done, ...body }) });
    const { user, onClose } = openForm({ activity: done });
    expect(screen.getByRole("checkbox", { name: "Follow-up done" })).toBeChecked();

    await user.clear(screen.getByLabelText("Follow-up date (optional)"));
    expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/activities/1")[0].body).toMatchObject({ follow_up_date: null, follow_up_done: false });
  });

  it("keeps the seconds of a time that has them", async () => {
    const { sent } = mockApi({ "PUT /activities/:id": (body: object) => ({ ...call, ...body }) });
    const { user, onClose } = openForm({ activity: { ...call, occurred_at: "2026-12-10T10:30:15" } });
    expect(screen.getByLabelText("When it happened")).toHaveValue("2026-12-10T10:30");
    await user.clear(screen.getByLabelText("When it happened"));
    await user.type(screen.getByLabelText("When it happened"), "2026-12-11T08:05:30");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/activities/1")[0].body).toMatchObject({ occurred_at: "2026-12-11T08:05:30" });
  });

  it("opens a stage change for editing as a call", () => {
    mockApi({});
    openForm({ activity: activities[2] });
    expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
  });

  it("shows a field-named server error beside that field", async () => {
    mockApi({ "PUT /activities/:id": apiError(422, "description: Keep it shorter") });
    const { user, onClose } = openForm({ activity: call });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Keep it shorter")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveAttribute("aria-invalid", "true");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows any other server error at the top of the form", async () => {
    mockApi({ "PUT /activities/:id": apiError(404, "That activity was deleted.") });
    const { user } = openForm({ activity: call });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That activity was deleted.");
  });

  it("Cancel closes without saving", async () => {
    const { calls } = mockApi({});
    const { user, onClose } = openForm({ activity: call });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });
});
