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
   * RN-07: Obtém a previsão meteorológica para as coordenadas fornecidas.
   *
   * Estratégia de resiliência:
   * 1. Consulta o cache com coordenadas arredondadas a 2 casas decimais.
   * 2. Se houver registro válido no cache, retorna imediatamente.
   * 3. Caso contrário, consulta o Open-Meteo, grava no cache (best-effort) e retorna.
   */
  async execute(lat: number, lon: number): Promise<WeatherForecast> {
    let cached: WeatherForecast | null = null;
    try {
      cached = await this.cacheRepository.get(lat, lon);
    } catch {
      // Falhas na leitura do cache não bloqueiam a consulta ao provedor externo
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

    // Gravação no cache de forma assíncrona tolerante a falhas
    await this.cacheRepository.set(lat, lon, forecast).catch(() => {
      /* falha silenciosa para não quebrar a resposta */
    });

    return forecast;
  }
}
