import { Router } from "express";
import { MongoPlaceRepository } from "../infrastructure/MongoPlaceRepository.js";
import { MongoWeatherCacheRepository } from "../../weather/infrastructure/MongoWeatherCacheRepository.js";
import { OpenMeteoService } from "../../weather/infrastructure/OpenMeteoService.js";
import { CreatePlaceUseCase } from "../application/CreatePlaceUseCase.js";
import { GetPlaceByIdUseCase } from "../application/GetPlaceByIdUseCase.js";
import { ListPlacesUseCase } from "../application/ListPlacesUseCase.js";
import { UpdatePlaceUseCase } from "../application/UpdatePlaceUseCase.js";
import { DeletePlaceUseCase } from "../application/DeletePlaceUseCase.js";
import { GetWeatherForecastUseCase } from "../../weather/application/GetWeatherForecastUseCase.js";
import { PlaceController } from "./PlaceController.js";
import { WeatherController } from "../../weather/presentation/WeatherController.js";

// ---------------------------------------------------------------------------
// Composition root — wire dependencies and build router
// ---------------------------------------------------------------------------

function buildPlacesRouter(): Router {
  // Repositories (lazy getDb)
  const placeRepository = new MongoPlaceRepository();
  const weatherCacheRepository = new MongoWeatherCacheRepository();

  // Services
  const openMeteoService = new OpenMeteoService();

  // Use cases — places
  const createPlaceUseCase = new CreatePlaceUseCase(placeRepository);
  const getPlaceByIdUseCase = new GetPlaceByIdUseCase(placeRepository);
  const listPlacesUseCase = new ListPlacesUseCase(placeRepository);
  const updatePlaceUseCase = new UpdatePlaceUseCase(placeRepository);
  const deletePlaceUseCase = new DeletePlaceUseCase(placeRepository);

  // Use cases — weather
  const getWeatherForecastUseCase = new GetWeatherForecastUseCase(
    openMeteoService,
    weatherCacheRepository,
  );

  // Controllers
  const placeController = new PlaceController(
    createPlaceUseCase,
    listPlacesUseCase,
    getPlaceByIdUseCase,
    updatePlaceUseCase,
    deletePlaceUseCase,
  );
  const weatherController = new WeatherController(
    getPlaceByIdUseCase,
    getWeatherForecastUseCase,
  );

  // Routes
  const router = Router();

  router.post("/places", placeController.create);
  router.get("/places", placeController.list);
  router.get("/places/:id", placeController.getById);
  router.patch("/places/:id", placeController.update);
  router.delete("/places/:id", placeController.delete);
  router.get("/places/:id/weather", weatherController.getForecast);

  return router;
}

export const placesRouter = buildPlacesRouter();
