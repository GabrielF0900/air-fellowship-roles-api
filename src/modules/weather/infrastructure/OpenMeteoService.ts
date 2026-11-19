import { z } from "zod";
import { ExternalServiceError } from "../../../shared/errors/AppError.js";
import { env } from "../../../config/env.js";
import type { WeatherForecast } from "../domain/Weather.js";
import type { WeatherService } from "../application/ports/WeatherPorts.js";

// ---------------------------------------------------------------------------
// Open-Meteo API validation schema (strict, no artificial fallbacks)
// ---------------------------------------------------------------------------

export const OpenMeteoDailyResponseSchema = z.object({
  daily: z.object({
    time: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Invalid date format"))
      .min(1, "Missing date time entry"),
    temperature_2m_max: z
      .array(z.number().finite("Max temperature must be a finite number"))
      .min(1, "Missing max temperature entry"),
    temperature_2m_min: z
      .array(z.number().finite("Min temperature must be a finite number"))
      .min(1, "Missing min temperature entry"),
    precipitation_sum: z
      .array(
        z
          .number()
          .finite("Precipitation sum must be a finite number")
          .nonnegative("Precipitation sum cannot be negative"),
      )
      .min(1, "Missing precipitation sum entry"),
    precipitation_probability_max: z
      .array(
        z
          .number()
          .finite("Precipitation probability must be a finite number")
          .min(0, "Precipitation probability cannot be less than 0")
          .max(100, "Precipitation probability cannot exceed 100"),
      )
      .min(1, "Missing precipitation probability entry"),
    sunrise: z
      .array(
        z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,
            "Invalid sunrise ISO-8601 format",
          ),
      )
      .min(1, "Missing sunrise entry"),
    sunset: z
      .array(
        z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,
            "Invalid sunset ISO-8601 format",
          ),
      )
      .min(1, "Missing sunset entry"),
  }),
  daily_units: z
    .object({
      temperature_2m_max: z.string().optional(),
      temperature_2m_min: z.string().optional(),
      precipitation_sum: z.string().optional(),
      precipitation_probability_max: z.string().optional(),
    })
    .optional(),
});

export type OpenMeteoDailyResponse = z.infer<
  typeof OpenMeteoDailyResponseSchema
>;

const ATTRIBUTION =
  "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/";

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class OpenMeteoService implements WeatherService {
  /**
   * Fetches a one-day weather forecast for the given coordinates using
   * the daily aggregated metrics from Open-Meteo.
   * Throws ExternalServiceError on rate-limiting (429), server errors (5xx),
   * or when the upstream response fails validation (incomplete or missing fields).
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

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch (cause) {
      throw new ExternalServiceError(
        `Failed to parse Open-Meteo response as JSON: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }

    const parseResult = OpenMeteoDailyResponseSchema.safeParse(rawJson);
    if (!parseResult.success) {
      const issues = parseResult.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      throw new ExternalServiceError(
        `Incomplete or invalid weather data received from Open-Meteo: ${issues}`,
      );
    }

    const { daily, daily_units } = parseResult.data;

    return {
      date: daily.time[0]!,
      precipitation: {
        sum: daily.precipitation_sum[0]!,
        probability: daily.precipitation_probability_max[0]!,
        unit: daily_units?.precipitation_sum ?? "mm",
      },
      temperature: {
        max: daily.temperature_2m_max[0]!,
        min: daily.temperature_2m_min[0]!,
        unit: daily_units?.temperature_2m_max ?? "°C",
      },
      sunrise: daily.sunrise[0]!,
      sunset: daily.sunset[0]!,
      attribution: ATTRIBUTION,
    };
  }
}
