import { API_ORIGIN } from "@/shared/config";

/** Where console-server answers with its clock. */
export const SERVER_TIME_REQUEST = { PATH: `${API_ORIGIN}/api/v1/serverTime` } as const;
