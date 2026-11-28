import type { AutomationNodePort } from "fluxiq/components/automation";

/** Each private record is a complete root occurrence graph, with all its retained descendants. */
export const WEB_AUTOMATION_HIERARCHY_RECORDS_PORT: AutomationNodePort = { id: "records", label: "Root graphs", valueType: "array", role: "data", resultPath: "records" };
