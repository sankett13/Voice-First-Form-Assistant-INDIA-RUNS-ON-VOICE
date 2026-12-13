import { api } from "../client";
import type { Health } from "../types";

export const healthService = {
  async check(): Promise<Health> {
    return (await api.get<Health>("/health", { timeout: 8000 })).data;
  },
};
