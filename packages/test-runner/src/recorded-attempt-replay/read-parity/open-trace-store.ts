import path from "node:path";
import { AutomationStudioProjectDatabasePool, AutomationStudioProjectGatewayTraceStore } from "fluxiq/automation";
import type { ClientGatewayTraceStore } from "fluxiq/client-gateway";

/** A recorded trace store opened read-only on a copied workspace's `.fluxiq`; no service, no engine entry, no model. */
export async function openRecordedTraceStore(input: { rootDir: string; projectId: string }): Promise<{ store: ClientGatewayTraceStore; close(): Promise<void> }> {
  const pool = new AutomationStudioProjectDatabasePool({ rootDir: path.join(input.rootDir, ".fluxiq", "artifacts", "automation-studio") });
  try {
    const store = await AutomationStudioProjectGatewayTraceStore.open({ pool, projectId: input.projectId });
    return { store, close: async () => { try { await store.close(); } finally { await pool.closeAll(); } } };
  } catch (error) {
    await pool.closeAll();
    throw error;
  }
}
