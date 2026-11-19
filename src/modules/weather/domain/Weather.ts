// ---------------------------------------------------------------------------
// Weather domain types
// ---------------------------------------------------------------------------

export interface TemperatureInfo {
  /** Maximum temperature in °C */
  max: number;
  /** Minimum temperature in °C */
  min: number;
  /** Unit string, e.g. "°C" */
  unit: string;
}

export interface PrecipitationInfo {
  /** Total precipitation sum in mm */
  sum: number;
  /** Probability of precipitation (0–100) */
  probability: number;
  /** Unit string, e.g. "mm" */
  unit: string;
}

export interface WeatherForecast {
  /** ISO-8601 date string this forecast is for, e.g. "2024-07-10" */
  date: string;
  precipitation: PrecipitationInfo;
  temperature: TemperatureInfo;
  /** ISO-8601 datetime string for sunrise */
  sunrise: string;
  /** ISO-8601 datetime string for sunset */
  sunset: string;
  /** Data source attribution, e.g. "Open-Meteo.com" */
  attribution: string;
}
