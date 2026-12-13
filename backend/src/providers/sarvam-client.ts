import axios, { AxiosError, type AxiosInstance } from "axios";
import { AppError } from "../lib/errors";
import { logger } from "../lib/logger";

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 2;

/** One axios client for all Sarvam calls, with the key header and retries on transient errors. */
export function createSarvamClient(apiKey: string, baseURL = "https://api.sarvam.ai"): AxiosInstance {
  const client = axios.create({ baseURL, timeout: 30_000, headers: { "api-subscription-key": apiKey } });

  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as (typeof error.config & { __retries?: number }) | undefined;
    const status = error.response?.status;
    if (config && (!status || RETRY_STATUS.has(status)) && (config.__retries ?? 0) < MAX_RETRIES) {
      config.__retries = (config.__retries ?? 0) + 1;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** config.__retries!));
      return client(config);
    }
    return Promise.reject(error);
  });

  return client;
}

/** Turns an upstream failure into an error the API can return, without leaking the key or the payload. */
export function toUpstreamError(service: "stt" | "tts", error: unknown): AppError {
  if (error instanceof AxiosError) {
    const status = error.response?.status;
    logger.error(`Sarvam ${service} failed`, { status, code: error.code });
    if (status === 400 || status === 422) return AppError.badRequest(`${service}_rejected`, "The speech service could not use that input.");
    return AppError.unavailable(`${service}_unavailable`, "The speech service could not be reached. Please try again.");
  }
  logger.error(`Sarvam ${service} failed`, { message: error instanceof Error ? error.message : String(error) });
  return AppError.unavailable(`${service}_unavailable`, "The speech service failed. Please try again.");
}
