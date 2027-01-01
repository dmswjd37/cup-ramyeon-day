import appData from "@/data/app-data.json";
import refreshStatus from "@/data/refresh-status.json";
import type { AppData } from "@/lib/plan/types";
import type { RefreshStatus } from "@/lib/refresh/types";

export const data = appData as unknown as AppData;
export const status = refreshStatus as unknown as RefreshStatus;
