import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Lets route handlers be async and sends their errors to the error middleware. */
export const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    handler(req, res, next).catch(next);
  };
