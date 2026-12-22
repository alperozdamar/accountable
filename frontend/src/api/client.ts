// A small fetch wrapper. Errors come back from the API as { detail: "message" }.
import { supabase } from "../lib/supabase";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// supabase-js refreshes the token when it is close to running out, so ask it on every call.
async function headers(hasBody: boolean): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
  };
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: await headers(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable's server. Check that it's running, then try again.");
  }
  if (res.status === 401) await supabase.auth.signOut({ scope: "local" }); // shows the sign-in screen (R64)
  if (res.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data && typeof data.detail === "string"
        ? data.detail
        : `Something went wrong (error ${res.status}).`;
    throw new ApiError(res.status, detail);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

/** Turn "field: message" from the API into a field name and message, for showing beside a field. */
export function fieldError(message: string): { field: string; message: string } | null {
  const match = /^([a-z_]+): (.+)$/.exec(message);
  return match ? { field: match[1], message: match[2] } : null;
}
