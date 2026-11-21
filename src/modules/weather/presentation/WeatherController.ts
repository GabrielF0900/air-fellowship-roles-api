import type { NextFunction, Request, Response } from "express";
import type { GetPlaceByIdUseCase } from "../../places/application/GetPlaceByIdUseCase.js";
import type { GetWeatherForecastUseCase } from "../application/GetWeatherForecastUseCase.js";

export class WeatherController {
  constructor(
    private readonly getPlaceByIdUseCase: GetPlaceByIdUseCase,
    private readonly getWeatherForecastUseCase: GetWeatherForecastUseCase,
  ) {}

  // ---------------------------------------------------------------------------
  // GET /places/:id/weather
  // ---------------------------------------------------------------------------

  getForecast = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params["id"]);

      // Resolve the place (throws NotFoundError if missing)
      const place = await this.getPlaceByIdUseCase.execute(id);

      // GeoJSON coordinates are [longitude, latitude]
      const [lon, lat] = place.location.coordinates;

      const forecast = await this.getWeatherForecastUseCase.execute(lat, lon);

      res.status(200).json(forecast);
    } catch (error) {
      next(error);
    }
  };
}
