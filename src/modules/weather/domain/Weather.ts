export interface TemperatureInfo {
  max: number;
  min: number;
  unit: string;
}

export interface PrecipitationInfo {
  sum: number;
  probability: number;
  unit: string;
}

export interface WeatherForecast {
  date: string;
  precipitation: PrecipitationInfo;
  temperature: TemperatureInfo;
  sunrise: string;
  sunset: string;
  attribution: string;
}
