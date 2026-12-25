import { Suspense } from "react";
import ClientDetailsQueryClient from "./ClientDetailsQueryClient";

export default function ClientDetailsQueryPage() {
  return (
    <Suspense fallback={<p role="status">Loading client details...</p>}>
      <ClientDetailsQueryClient />
    </Suspense>
  );
}
