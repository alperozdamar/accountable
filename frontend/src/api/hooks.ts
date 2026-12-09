// Typed TanStack Query hooks, one set per resource. Every change refetches everything the
// screens show, so tables, record pages, the board and the dashboard always agree.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isoDay } from "../lib/format";
import { moveCard } from "../lib/board";
import { api } from "./client";
import type {
  Activity,
  ActivityInput,
  Board,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealDetail,
  DealInput,
  DeleteImpact,
  Organization,
  OrganizationDetail,
  OrganizationInput,
} from "./types";
import type { Stage } from "../lib/stages";

export const keys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  pipeline: ["pipeline"] as const,
  dashboard: ["dashboard"] as const,
  impact: (kind: string, id: number) => ["impact", kind, id] as const,
};

// --- Reads ------------------------------------------------------------------------------

export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api.get<Organization[]>("/organizations") });

export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`) });

export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });

export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });

export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });

export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });

export const usePipeline = () => useQuery({ queryKey: keys.pipeline, queryFn: () => api.get<Board>("/pipeline") });

export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/dashboard") });

export type RecordKind = "organizations" | "contacts" | "deals";

export const useDeleteImpact = (kind: RecordKind, id: number | null) =>
  useQuery({
    queryKey: keys.impact(kind, id ?? 0),
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });

// --- Changes ----------------------------------------------------------------------------

function useRefreshAll() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}

function useSave<TInput, TResult>(path: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: TInput }) =>
      id ? api.put<TResult>(`${path}/${id}`, input) : api.post<TResult>(path, input),
    onSuccess: refresh,
  });
}

export const useSaveOrganization = () => useSave<OrganizationInput, Organization>("/organizations");
export const useSaveContact = () => useSave<ContactInput, Contact>("/contacts");
export const useSaveDeal = () => useSave<DealInput, Deal>("/deals");
export const useSaveActivity = () => useSave<ActivityInput, Activity>("/activities");

export function useDeleteRecord(kind: RecordKind | "activities") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
    // Refetch everything except the deleted record and its delete-impact, which would now
    // answer 404. The page showing the record navigates away instead.
    onSuccess: (_data, id) =>
      client.invalidateQueries({
        predicate: (q) => {
          const [first, second] = q.queryKey;
          if (first === "impact") return false;
          return !(kind !== "activities" && first === kind && second === id);
        },
      }),
  });
}

export function useMarkDone() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => api.post<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: refresh,
  });
}

interface MoveVars {
  dealId: number;
  stage: Stage;
  aboveId: number | null;
  belowId: number | null;
  /** The board with the card already moved, shown until the server replies. */
  board?: Board;
}

/** Move a card: update the cached board at once, then save; roll back if the server says no (R31). */
export function useMoveDeal(onError: (message: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ dealId, stage, aboveId, belowId }: MoveVars) =>
      api.post<Deal>(`/deals/${dealId}/move`, { stage, above_id: aboveId, below_id: belowId }),
    onMutate: async (vars: MoveVars) => {
      await client.cancelQueries({ queryKey: keys.pipeline });
      const previous = client.getQueryData<Board>(keys.pipeline);
      if (vars.board) client.setQueryData(keys.pipeline, vars.board);
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) client.setQueryData(keys.pipeline, context.previous);
      onError(error instanceof Error ? error.message : "The move couldn't be saved.");
    },
    onSettled: () => client.invalidateQueries(),
  });
}

/** Work out a move on the cached board, for useMoveDeal. */
export function planMove(board: Board, dealId: number, stage: Stage, index: number) {
  return moveCard(board, dealId, stage, index, isoDay());
}
