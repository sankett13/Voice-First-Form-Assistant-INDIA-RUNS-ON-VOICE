import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it, vi } from "vitest";
import { createApiClient, onApiError, toApiError } from "./client";
import { ApiError } from "./errors";

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data: unknown } | Error;

function clientReplying(handler: Handler) {
  const client = createApiClient("http://api.test/api");
  client.defaults.adapter = async (config) => {
    const result = handler(config);
    if (result instanceof Error) throw result;
    const response = { ...result, statusText: "", headers: {}, config };
    if (result.status >= 400) throw new AxiosError("failed", "ERR_BAD_REQUEST", config, null, response);
    return response;
  };
  return client;
}

describe("api client", () => {
  it("unwraps the { data } envelope", async () => {
    const client = clientReplying(() => ({ status: 200, data: { data: { id: "abc" } } }));
    expect((await client.get("/sessions/abc")).data).toEqual({ id: "abc" });
  });

  it("passes non-envelope bodies (HTML, CSS) through untouched", async () => {
    const client = clientReplying(() => ({ status: 200, data: "<html></html>" }));
    expect((await client.get("/document")).data).toBe("<html></html>");
  });

  it("turns an error body into an ApiError with the server's code and message", async () => {
    const client = clientReplying(() => ({ status: 404, data: { error: { code: "session_not_found", message: "This session has expired." } } }));
    const error = await client.get("/sessions/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "session_not_found", status: 404, message: "This session has expired." });
    expect((error as ApiError).isSessionGone).toBe(true);
  });

  it("reports an unreachable server as a network error", async () => {
    const client = clientReplying((config) => new AxiosError("Network Error", "ERR_NETWORK", config));
    const error = (await client.get("/health").catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe("network");
    expect(error.isNetwork).toBe(true);
  });

  it("reports a timeout", () => {
    expect(toApiError(new AxiosError("timeout", "ECONNABORTED"))).toMatchObject({ code: "timeout", status: 0 });
  });

  it("tells listeners about every failure, but not about cancellations", async () => {
    const seen = vi.fn();
    const stop = onApiError(seen);
    const failing = clientReplying(() => ({ status: 500, data: { error: { code: "internal_error", message: "boom" } } }));
    await failing.get("/x").catch(() => {});
    expect(seen).toHaveBeenCalledTimes(1);

    const canceled = clientReplying((config) => new AxiosError("canceled", "ERR_CANCELED", config));
    await canceled.get("/x").catch(() => {});
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
  });

  it("sends a recording as multipart form data, untouched", async () => {
    let sent: unknown;
    const client = clientReplying((config) => {
      sent = config.data;
      return { status: 200, data: { data: {} } };
    });
    const form = new FormData();
    form.append("audio", new Blob(["x"]), "a.webm");
    await client.post("/sessions/x/answer", form);
    expect(sent).toBe(form);
  });
});
