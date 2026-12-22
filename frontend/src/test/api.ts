// A fake Accountable API for unit tests: stands in for fetch, answers from a table of routes,
// and records every request so a test can check what the screen sent.
import { vi } from "vitest";

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

type Params = Record<string, string>;
type Handler = (body: unknown, params: Params) => unknown;
/** "GET /deals/:id" → the response body, a Response (for errors), or a handler that returns one. */
export type Routes = Record<string, unknown>;

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

/** An error the way the API sends it: { detail } with a 4xx or 5xx status. */
export function apiError(status: number, detail: string): Response {
  return json({ detail }, status);
}

function matchRoute(routes: Routes, method: string, fullPath: string): { value: unknown; params: Params } | null {
  const [path, query = ""] = fullPath.split("?");
  const queryParams: Params = Object.fromEntries(new URLSearchParams(query)); // "?q=acm" reaches a handler as params.q
  for (const [key, value] of Object.entries(routes)) {
    const [routeMethod, pattern] = key.split(" ");
    if (routeMethod !== method) continue;
    const names: string[] = [];
    const regex = new RegExp(
      "^" +
        pattern.replace(/:(\w+)/g, (_, name: string) => {
          names.push(name);
          return "([^/?]+)";
        }) +
        "$",
    );
    const found = regex.exec(path);
    if (found)
      return { value, params: { ...queryParams, ...Object.fromEntries(names.map((n, i) => [n, found[i + 1]])) } };
  }
  return null;
}

/**
 * Replace fetch with the fake API. Routes are looked up by "METHOD /path", where :name matches
 * one path segment. A request with no route gets a 404, as the real API would answer.
 */
export function mockApi(routes: Routes) {
  const calls: ApiCall[] = [];
  const authorizations: (string | null)[] = []; // the Authorization header of each call, in the same order
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = String(input).replace(/^\/api/, "");
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    authorizations.push(new Headers(init?.headers).get("Authorization"));
    calls.push({ method, path, body });
    const route = matchRoute(routes, method, path);
    if (!route) return apiError(404, "Not found.");
    const result = typeof route.value === "function" ? await (route.value as Handler)(body, route.params) : route.value;
    if (result instanceof Response) return result;
    if (result === undefined) return new Response(null, { status: 204 });
    return json(result);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls,
    authorizations,
    /** The requests sent with this method to paths starting with this prefix. */
    sent: (method: string, pathPrefix: string) =>
      calls.filter((c) => c.method === method && c.path.startsWith(pathPrefix)),
  };
}
