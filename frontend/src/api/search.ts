// The search box's data: a few matches in each of three groups (R73, R74).
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Stage } from "../lib/stages";
import { api } from "./client";

export const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 200; // what the API accepts

export interface OrganizationMatch {
  id: number;
  name: string;
}

export interface ContactMatch {
  id: number;
  name: string;
  organization_name: string;
}

export interface DealMatch {
  id: number;
  name: string;
  organization_name: string | null;
  stage: Stage;
}

export interface SearchResults {
  organizations: OrganizationMatch[];
  contacts: ContactMatch[];
  deals: DealMatch[];
}

export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["search", q],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData, // the old results stay until the new ones arrive, so the list doesn't flash
  });
}
