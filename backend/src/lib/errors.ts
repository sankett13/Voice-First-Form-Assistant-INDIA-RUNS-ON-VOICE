/** An error the API can show to the caller. Anything else becomes a 500. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(code: string, message: string) {
    return new AppError(400, code, message);
  }
  static notFound(code: string, message: string) {
    return new AppError(404, code, message);
  }
  static conflict(code: string, message: string) {
    return new AppError(409, code, message);
  }
  /** A speech, language-model or other upstream service is not set up or failed. */
  static unavailable(code: string, message: string) {
    return new AppError(503, code, message);
  }
}
