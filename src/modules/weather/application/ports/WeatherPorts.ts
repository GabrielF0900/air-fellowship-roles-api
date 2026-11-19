import type { WeatherForecast } from "../../domain/Weather.js";

export interface WeatherService {
  getForecast(lat: number, lon: number): Promise<WeatherForecast>;
}

export interface WeatherCacheRepository {
  get(lat: number, lon: number): Promise<WeatherForecast | null>;
  set(lat: number, lon: number, forecast: WeatherForecast): Promise<void>;
}
