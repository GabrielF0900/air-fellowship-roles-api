import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError.js";

/**
 * Global Express error-handling middleware.
 *
 * Must be registered as the **last** middleware in the application so that
 * errors forwarded via `next(err)` from any route or middleware reach it.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void req;
  void next;
  // Log every error for observability
  console.error("[errorHandler]", error);

  // Known domain / application errors
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  // Zod validation errors (from schema.parse() inside controllers)
  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        issues: error.issues,
      },
    });
    return;
  }

  // Unknown errors — never leak internals in production
  const message =
    process.env["NODE_ENV"] !== "production" && error instanceof Error
      ? error.message
      : "Internal server error";

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message,
    },
  });
}
