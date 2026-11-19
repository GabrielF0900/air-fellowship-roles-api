import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GetWeatherForecastUseCase } from "../src/modules/weather/application/GetWeatherForecastUseCase.js";
import type { WeatherForecast } from "../src/modules/weather/domain/Weather.js";
import type {
  WeatherCacheRepository,
  WeatherService,
} from "../src/modules/weather/application/ports/WeatherPorts.js";
import { ExternalServiceError } from "../src/shared/errors/AppError.js";

// ---------------------------------------------------------------------------
// Mock Weather Service & In-Memory Cache
// ---------------------------------------------------------------------------

class MockOpenMeteoService implements WeatherService {
  public callCount = 0;
  public shouldFailWith: Error | null = null;

  async getForecast(lat: number, lon: number): Promise<WeatherForecast> {
    void lat;
    void lon;
    this.callCount++;
    if (this.shouldFailWith) {
      throw this.shouldFailWith;
    }

    return {
      date: "2026-11-19",
      precipitation: {
        sum: 0,
        probability: 0,
        unit: "mm",
      },
      temperature: {
        max: 24.5,
        min: 16.0,
        unit: "°C",
      },
      sunrise: "2026-11-19T05:12",
      sunset: "2026-11-19T18:43",
      attribution:
        "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/",
    };
  }
}

class InMemoryWeatherCacheRepository implements WeatherCacheRepository {
  private cache = new Map<string, WeatherForecast>();

  async get(lat: number, lon: number): Promise<WeatherForecast | null> {
    const key = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
    return this.cache.get(key) ?? null;
  }

  async set(
    lat: number,
    lon: number,
    forecast: WeatherForecast,
  ): Promise<void> {
    const key = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
    this.cache.set(key, forecast);
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Weather Use Cases (RN-07)", () => {
  it("RN-07: Obtém previsão com precipitação, temperatura, sol e atribuição CC BY 4.0", async () => {
    const service = new MockOpenMeteoService();
    const cache = new InMemoryWeatherCacheRepository();
    const useCase = new GetWeatherForecastUseCase(service, cache);

    const forecast = await useCase.execute(-23.5874, -46.6576);

    assert.equal(service.callCount, 1);
    assert.ok(forecast.temperature);
    assert.ok(forecast.precipitation);
    assert.ok(forecast.sunrise);
    assert.ok(forecast.sunset);
    assert.match(forecast.attribution, /CC BY 4.0/);
    assert.match(forecast.attribution, /Open-Meteo/);
  });

  it("RN-07: Utiliza cache para coordenadas arredondadas a 2 casas decimais", async () => {
    const service = new MockOpenMeteoService();
    const cache = new InMemoryWeatherCacheRepository();
    const useCase = new GetWeatherForecastUseCase(service, cache);

    // 1ª chamada -> busca no serviço
    const forecast1 = await useCase.execute(-23.581, -46.652);
    assert.equal(service.callCount, 1);

    // 2ª chamada com coordenadas que arredondam para o mesmo valor (-23.58, -46.65)
    const forecast2 = await useCase.execute(-23.584, -46.654);
    assert.equal(service.callCount, 1); // Continua 1 -> cache hit!
    assert.deepEqual(forecast1, forecast2);
  });

  it("RN-07: Propaga ExternalServiceError em caso de falha externa (429 / 5xx)", async () => {
    const service = new MockOpenMeteoService();
    service.shouldFailWith = new ExternalServiceError(
      "Open-Meteo rate limit exceeded (429).",
    );
    const cache = new InMemoryWeatherCacheRepository();
    const useCase = new GetWeatherForecastUseCase(service, cache);

    await assert.rejects(
      async () => {
        await useCase.execute(-23.0, -45.0);
      },
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /429/);
        return true;
      },
    );
  });

  it("RN-07: Falha na leitura do cache não interrompe a consulta ao provedor externo", async () => {
    const service = new MockOpenMeteoService();
    const failingCache: WeatherCacheRepository = {
      async get() {
        throw new Error("MongoDB connection timeout in cache");
      },
      async set() {
        throw new Error("MongoDB write failed");
      },
    };
    const useCase = new GetWeatherForecastUseCase(service, failingCache);

    const forecast = await useCase.execute(-23.58, -46.65);
    assert.equal(service.callCount, 1);
    assert.ok(forecast.temperature);
    assert.match(forecast.attribution, /Open-Meteo/);
  });
});
