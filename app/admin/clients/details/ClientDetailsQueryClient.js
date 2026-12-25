"use client";

import { useSearchParams } from "next/navigation";
import ClientDetails from "../[id]/ClientDetails";

export default function ClientDetailsQueryClient() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get("id");

  if (!clientId) {
    return <p role="alert">Client ID is missing from this link.</p>;
  }

  return <ClientDetails clientId={clientId} />;
}
