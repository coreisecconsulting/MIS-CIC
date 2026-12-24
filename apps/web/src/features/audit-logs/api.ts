import { auditLogPageSchema } from "@cic/contracts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";

/** Tanpa pembaruan otomatis: riwayat dimuat saat halaman, filter, atau posisi berubah. */
export function useAuditLogs(query: string) {
  return useQuery({
    queryKey: ["audit-logs", query],
    queryFn: ({ signal }) => apiGet(`/admin/audit-logs?${query}`, auditLogPageSchema, { signal }),
    placeholderData: keepPreviousData,
    // Berisi nama orang: dibuang saat pengguna atau izinnya berganti.
    meta: { sensitive: true },
  });
}
