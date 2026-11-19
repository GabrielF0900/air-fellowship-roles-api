import express, { type Request, type Response } from "express";
import swaggerUi from "swagger-ui-express";
import { connectToDatabase } from "./shared/database/mongoClient.js";
import { MongoPlaceRepository } from "./modules/places/infrastructure/MongoPlaceRepository.js";
import { MongoWeatherCacheRepository } from "./modules/weather/infrastructure/MongoWeatherCacheRepository.js";
import { placesRouter } from "./modules/places/presentation/placesRouter.js";
import { errorHandler } from "./shared/middlewares/errorHandler.js";
import { openApiSpec } from "./docs/openapi.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

export async function initializeApp(): Promise<void> {
  const db = await connectToDatabase();
  // Ensure required indexes exist before traffic is accepted
  const placesRepo = new MongoPlaceRepository(db);
  await placesRepo.ensureIndexes();
  const weatherRepo = new MongoWeatherCacheRepository(db);
  await weatherRepo.ensureIndexes();
}

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------

app.get("/health", (_request: Request, response: Response) => {
  response.status(200).json({
    status: "ok",
    service: "roles-api",
  });
});

// ---------------------------------------------------------------------------
// API Documentation (OpenAPI / Swagger UI)
// ---------------------------------------------------------------------------

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.get("/api/docs/json", (_request: Request, response: Response) => {
  response.status(200).json(openApiSpec);
});

// ---------------------------------------------------------------------------
// Application Routes
// ---------------------------------------------------------------------------

app.use(placesRouter);
app.use("/api/v1", placesRouter);

// ---------------------------------------------------------------------------
// Global error handler (must be registered last)
// ---------------------------------------------------------------------------

app.use(errorHandler);

export default app;
