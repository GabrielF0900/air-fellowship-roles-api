import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError.js";

/**
 * Middleware global de tratamento e formatação de erros do Express.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void req;
  void next;

  // Erros operacionais tipados da aplicação (domínio e regras de negócio)
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      console.error("[errorHandler]", error);
    }
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  // Erros de validação do Zod (schemas de entrada nos controladores)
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

  // Erros imprevistos de infraestrutura ou runtime
  console.error("[errorHandler] Unexpected server error:", error);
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
