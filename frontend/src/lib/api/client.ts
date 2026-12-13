/**
 * The one API client. Every service uses it, so base URL, timeouts, response unwrapping and
 * error handling live in one place.
 */
import axios, { AxiosError, type AxiosInstance } from "axios";
import { ApiError } from "./errors";

/** Where the backend is. Audio files are served from the same origin. */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

interface ErrorBody {
  error?: { code?: string; message?: string };
}

type Listener = (error: ApiError) => void;
const listeners = new Set<Listener>();

/** Called for every failed request, for things like "the session has expired". Returns an unsubscribe. */
export function onApiError(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof AxiosError) {
    const body = error.response?.data as ErrorBody | undefined;
    if (error.response) {
      return new ApiError(body?.error?.code ?? "http_error", body?.error?.message ?? "The server could not complete that.", error.response.status);
    }
    if (error.code === "ECONNABORTED") return new ApiError("timeout", "The server took too long to answer.", 0);
    if (error.code === "ERR_CANCELED") return new ApiError("canceled", "Canceled.", 0);
    return new ApiError("network", "The server could not be reached.", 0);
  }
  return new ApiError("unknown", error instanceof Error ? error.message : "Something went wrong.", 0);
}

export function createApiClient(baseURL = `${API_ORIGIN}/api`): AxiosInstance {
  const client = axios.create({ baseURL, timeout: 45_000, headers: { Accept: "application/json" } });

  client.interceptors.response.use(
    (response) => {
      // The API wraps successful JSON in { data }. Other bodies (HTML, CSS) pass through.
      const body = response.data as unknown;
      if (body && typeof body === "object" && "data" in body) response.data = (body as { data: unknown }).data;
      return response;
    },
    (error: unknown) => {
      const apiError = toApiError(error);
      if (apiError.code !== "canceled") listeners.forEach((notify) => notify(apiError));
      return Promise.reject(apiError);
    },
  );

  return client;
}

export const api = createApiClient();
