/** Every failed API call becomes one of these, whatever went wrong underneath. */
export class ApiError extends Error {
  constructor(
    /** Machine-readable, such as "session_not_found" or "network". */
    readonly code: string,
    message: string,
    /** HTTP status, or 0 when the server could not be reached. */
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isSessionGone(): boolean {
    return this.status === 404 && this.code === "session_not_found";
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}
