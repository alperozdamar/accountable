import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { fakeMatchMedia, resetDeviceColorScheme } from "./colorScheme";
import { resetFakeSupabase } from "./supabase";

// No test reaches Supabase: every one gets the fake client, signed in unless it says otherwise.
vi.mock("../lib/supabase", async () => ({ supabase: (await import("./supabase")).fakeSupabase }));
beforeEach(() => {
  resetFakeSupabase();
  resetDeviceColorScheme();
  vi.stubGlobal("matchMedia", fakeMatchMedia);
});

afterEach(() => cleanup());

// jsdom has no layout, so charts and drag and drop need these to exist.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

afterEach(() => {
  vi.unstubAllGlobals();
});
