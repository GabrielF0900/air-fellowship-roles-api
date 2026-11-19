import { ExternalServiceError } from "../../../shared/errors/AppError.js";
import { env } from "../../../config/env.js";
import type { WeatherForecast } from "../domain/Weather.js";
import type { WeatherService } from "../application/ports/WeatherPorts.js";

// ---------------------------------------------------------------------------
// Open-Meteo API response shapes (minimal, only what we use)
// ---------------------------------------------------------------------------

interface OpenMeteoResponse {
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation: number[];
  };
  hourly_units: {
    temperature_2m: string;
    precipitation: string;
  };
  daily: {
    time: string[];
    sunrise: string[];
    sunset: string[];
  };
}

const ATTRIBUTION =
  "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/";

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class OpenMeteoService implements WeatherService {
  /**
   * Fetches a one-day weather forecast for the given coordinates.
   * Throws ExternalServiceError on rate-limiting (429) or server errors (5xx).
   */
  async getForecast(lat: number, lon: number): Promise<WeatherForecast> {
    const url = new URL(`${env.OPEN_METEO_BASE_URL}/forecast`);
    url.searchParams.set("latitude", lat.toString());
    url.searchParams.set("longitude", lon.toString());
    url.searchParams.set("hourly", "temperature_2m,precipitation");
    url.searchParams.set("daily", "sunrise,sunset");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "1");

    let response: Response;
    try {
      response = await fetch(url.toString());
    } catch (cause) {
      throw new ExternalServiceError(
        `Failed to reach Open-Meteo: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }

    if (response.status === 429) {
      throw new ExternalServiceError("Open-Meteo rate limit exceeded (429).");
    }

    if (response.status >= 500) {
      throw new ExternalServiceError(
        `Open-Meteo server error: ${response.status} ${response.statusText}`,
      );
    }

    if (!response.ok) {
      throw new ExternalServiceError(
        `Unexpected Open-Meteo response: ${response.status} ${response.statusText}`,
      );
    }

    const data = (await response.json()) as OpenMeteoResponse;

    // Use first element of hourly arrays for current conditions
    const temperature = data.hourly.temperature_2m[0] ?? 0;
    const precipitation = data.hourly.precipitation[0] ?? 0;
    const temperatureUnit = data.hourly_units?.temperature_2m ?? "°C";
    const precipitationUnit = data.hourly_units?.precipitation ?? "mm";

    const date = data.daily.time[0] ?? new Date().toISOString().slice(0, 10);
    const sunrise = data.daily.sunrise[0] ?? "";
    const sunset = data.daily.sunset[0] ?? "";

    return {
      date,
      precipitation: {
        sum: precipitation,
        probability: 0, // hourly endpoint does not provide probability
        unit: precipitationUnit,
      },
      temperature: {
        max: temperature,
        min: temperature,
        unit: temperatureUnit,
      },
      sunrise,
      sunset,
      attribution: ATTRIBUTION,
    };
  }
}
