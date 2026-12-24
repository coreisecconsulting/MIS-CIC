import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { DataRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AccountToasts } from "./AccountBoundary";
import { trackHistoryOwners } from "./history-owners";

type Props = { client: QueryClient; router: DataRouter };

/** Seluruh aplikasi internal. Dipakai entri dan test, supaya pemasangannya selalu sama. */
export function App({ client, router }: Props) {
  // Sebelum gambar pertama, jadi tidak ada perpindahan halaman yang terlewat.
  useState(() => trackHistoryOwners(router, client));
  return (
    <QueryClientProvider client={client}>
      <AccountToasts>
        <RouterProvider router={router} />
      </AccountToasts>
    </QueryClientProvider>
  );
}
