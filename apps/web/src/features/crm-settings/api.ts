import {
  crmSettingsResponseSchema,
  type OrderCrmColumns,
  type UpdateCrmColumn,
  type UpdateCrmStage,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import { useGuardedWrite } from "@/session/private-data";

const SETTINGS = ["crm-settings"];

export function useCrmSettings() {
  return useQuery({
    queryKey: SETTINGS,
    queryFn: ({ signal }) => apiGet("/crm/settings", crmSettingsResponseSchema, { signal }),
    select: (response) => response.data,
  });
}

export type SettingsChange =
  | { kind: "stage"; key: string; input: UpdateCrmStage }
  | { kind: "column"; key: string; input: UpdateCrmColumn }
  | { kind: "order"; input: OrderCrmColumns };

const targetOf = (change: SettingsChange) => {
  if (change.kind === "order") return ["PUT", "/crm/column-order"] as const;
  const list = change.kind === "stage" ? "stages" : "columns";
  return ["PATCH", `/crm/${list}/${encodeURIComponent(change.key)}`] as const;
};

export function useChangeCrmSettings() {
  const client = useQueryClient();
  return useGuardedWrite({
    send: (change: SettingsChange, headers) => {
      const [method, path] = targetOf(change);
      return apiSend(method, path, change.input, crmSettingsResponseSchema, headers);
    },
    // Dimuat ulang juga saat gagal, supaya versi terbaru langsung terlihat. Nama tahap dipakai
    // daftar dan rincian klien.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: SETTINGS });
      void client.invalidateQueries({ queryKey: ["clients"] });
    },
  });
}
