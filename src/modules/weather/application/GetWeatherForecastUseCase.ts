import { ExternalServiceError } from "../../../shared/errors/AppError.js";
import type { WeatherForecast } from "../domain/Weather.js";
import type {
  WeatherService,
  WeatherCacheRepository,
} from "./ports/WeatherPorts.js";

// ---------------------------------------------------------------------------
// Use case
// ---------------------------------------------------------------------------

export class GetWeatherForecastUseCase {
  constructor(
    private readonly weatherService: WeatherService,
    private readonly cacheRepository: WeatherCacheRepository,
  ) {}

  /**
   * Returns a weather forecast for the given coordinates.
   *
   * Strategy:
   * 1. Check the cache (key is coordinates rounded to 2 decimal places).
   *    Cache read errors are swallowed so they never block fetching fresh data.
   * 2. If a cached entry exists, return it immediately.
   * 3. Otherwise, fetch from Open-Meteo, persist in cache (best effort), and return.
   *
   * Throws ExternalServiceError when the upstream call fails.
   */
  async execute(lat: number, lon: number): Promise<WeatherForecast> {
    let cached: WeatherForecast | null = null;
    try {
      cached = await this.cacheRepository.get(lat, lon);
    } catch {
      // Best-effort cache lookup: if reading from cache fails, continue to upstream provider
    }

    if (cached !== null) {
      return cached;
    }

    let forecast: WeatherForecast;
    try {
      forecast = await this.weatherService.getForecast(lat, lon);
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      throw new ExternalServiceError(
        `Unexpected error fetching weather forecast: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    // Best-effort cache write — do not block or fail on cache errors
    await this.cacheRepository.set(lat, lon, forecast).catch(() => {
      /* intentionally swallowed */
    });

    return forecast;
  }
}
