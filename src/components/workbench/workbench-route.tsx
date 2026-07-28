"use client";

import { useSearchParams } from "next/navigation";
import { Workbench } from "@/components/workbench/workbench";

/**
 * Reading the intent on the client keeps the route fully static, so the app can
 * be served from any host with no server involved in a document's life.
 */
export function WorkbenchRoute() {
  const intent = useSearchParams().get("intent") ?? undefined;
  return <Workbench intent={intent} />;
}
