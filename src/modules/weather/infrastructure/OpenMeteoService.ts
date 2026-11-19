import { ExternalServiceError } from "../../../shared/errors/AppError.js";
import { env } from "../../../config/env.js";
import type { WeatherForecast } from "../domain/Weather.js";
import type { WeatherService } from "../application/ports/WeatherPorts.js";

// ---------------------------------------------------------------------------
// Open-Meteo API response shapes
// ---------------------------------------------------------------------------

interface OpenMeteoResponse {
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    sunrise: string[];
    sunset: string[];
  };
  daily_units?: {
    temperature_2m_max?: string;
    temperature_2m_min?: string;
    precipitation_sum?: string;
    precipitation_probability_max?: string;
  };
}

const ATTRIBUTION =
  "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/";

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class OpenMeteoService implements WeatherService {
  /**
   * Fetches a one-day weather forecast for the given coordinates using
   * the daily aggregated metrics from Open-Meteo.
   * Throws ExternalServiceError on rate-limiting (429) or server errors (5xx).
   */
  async getForecast(lat: number, lon: number): Promise<WeatherForecast> {
    const url = new URL(`${env.OPEN_METEO_BASE_URL}/forecast`);
    url.searchParams.set("latitude", lat.toString());
    url.searchParams.set("longitude", lon.toString());
    url.searchParams.set(
      "daily",
      "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset",
    );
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

    const date = data.daily?.time?.[0] ?? new Date().toISOString().slice(0, 10);
    const maxTemp = data.daily?.temperature_2m_max?.[0] ?? 0;
    const minTemp = data.daily?.temperature_2m_min?.[0] ?? 0;
    const tempUnit = data.daily_units?.temperature_2m_max ?? "°C";

    const precipSum = data.daily?.precipitation_sum?.[0] ?? 0;
    const precipProb = data.daily?.precipitation_probability_max?.[0] ?? 0;
    const precipUnit = data.daily_units?.precipitation_sum ?? "mm";

    const sunrise = data.daily?.sunrise?.[0] ?? "";
    const sunset = data.daily?.sunset?.[0] ?? "";

    return {
      date,
      precipitation: {
        sum: precipSum,
        probability: precipProb,
        unit: precipUnit,
      },
      temperature: {
        max: maxTemp,
        min: minTemp,
        unit: tempUnit,
      },
      sunrise,
      sunset,
      attribution: ATTRIBUTION,
    };
  }
}
