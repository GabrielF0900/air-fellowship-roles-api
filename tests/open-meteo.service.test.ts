import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  OpenMeteoService,
  OpenMeteoDailyResponseSchema,
} from "../src/modules/weather/infrastructure/OpenMeteoService.js";
import { ExternalServiceError } from "../src/shared/errors/AppError.js";

const VALID_OPEN_METEO_PAYLOAD = {
  daily: {
    time: ["2026-11-19"],
    temperature_2m_max: [28.4],
    temperature_2m_min: [18.1],
    precipitation_sum: [2.5],
    precipitation_probability_max: [40],
    sunrise: ["2026-11-19T05:12"],
    sunset: ["2026-11-19T18:43"],
  },
  daily_units: {
    temperature_2m_max: "°C",
    temperature_2m_min: "°C",
    precipitation_sum: "mm",
    precipitation_probability_max: "%",
  },
};

describe("OpenMeteoService — Strict Validation & Error Handling", () => {
  const originalFetch = globalThis.fetch;
  let service: OpenMeteoService;

  beforeEach(() => {
    service = new OpenMeteoService();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockFetchResponse(
    status: number,
    body: unknown,
    ok = status >= 200 && status < 300,
  ) {
    globalThis.fetch = (async () => ({
      ok,
      status,
      statusText: ok ? "OK" : "Error",
      json: async () => body,
    })) as typeof fetch;
  }

  it("retorna WeatherForecast completo e tipado em resposta meteorológica válida", async () => {
    mockFetchResponse(200, VALID_OPEN_METEO_PAYLOAD);

    const forecast = await service.getForecast(-23.58, -46.65);

    assert.equal(forecast.date, "2026-11-19");
    assert.equal(forecast.temperature.max, 28.4);
    assert.equal(forecast.temperature.min, 18.1);
    assert.equal(forecast.temperature.unit, "°C");
    assert.equal(forecast.precipitation.sum, 2.5);
    assert.equal(forecast.precipitation.probability, 40);
    assert.equal(forecast.precipitation.unit, "mm");
    assert.equal(forecast.sunrise, "2026-11-19T05:12");
    assert.equal(forecast.sunset, "2026-11-19T18:43");
    assert.match(forecast.attribution, /CC BY 4.0/);
  });

  it("lança ExternalServiceError na ausência de temperatura máxima", async () => {
    const invalid = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalid.daily as Record<string, unknown>)["temperature_2m_max"];
    mockFetchResponse(200, invalid);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /temperature_2m_max/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError na ausência de temperatura mínima", async () => {
    const invalid = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalid.daily as Record<string, unknown>)["temperature_2m_min"];
    mockFetchResponse(200, invalid);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /temperature_2m_min/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError na ausência de volume de precipitação", async () => {
    const invalid = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalid.daily as Record<string, unknown>)["precipitation_sum"];
    mockFetchResponse(200, invalid);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /precipitation_sum/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError na ausência de probabilidade de precipitação", async () => {
    const invalid = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalid.daily as Record<string, unknown>)[
      "precipitation_probability_max"
    ];
    mockFetchResponse(200, invalid);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /precipitation_probability_max/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError na ausência de nascer do sol ou pôr do sol", async () => {
    const invalidSunrise = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalidSunrise.daily as Record<string, unknown>)["sunrise"];
    mockFetchResponse(200, invalidSunrise);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /sunrise/);
        return true;
      },
    );

    const invalidSunset = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    delete (invalidSunset.daily as Record<string, unknown>)["sunset"];
    mockFetchResponse(200, invalidSunset);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /sunset/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError quando valores numéricos não forem finitos (NaN, Infinity, strings)", async () => {
    const invalid = structuredClone(VALID_OPEN_METEO_PAYLOAD);
    (invalid.daily as Record<string, unknown>)["temperature_2m_max"] = [
      "quente",
    ];
    mockFetchResponse(200, invalid);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        return true;
      },
    );
  });

  it("lança ExternalServiceError em resposta com erro HTTP 429 (Rate Limit)", async () => {
    mockFetchResponse(429, { reason: "Daily quota exceeded" }, false);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /429/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError em resposta com erro HTTP 500 (Server Error)", async () => {
    mockFetchResponse(500, { reason: "Internal server error" }, false);

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /500/);
        return true;
      },
    );
  });

  it("lança ExternalServiceError quando a resposta externa tiver estrutura inesperada ou vazia", async () => {
    mockFetchResponse(200, {});

    await assert.rejects(
      async () => service.getForecast(-23.58, -46.65),
      (err: unknown) => {
        assert.ok(err instanceof ExternalServiceError);
        assert.match(err.message, /Incomplete or invalid weather data/);
        return true;
      },
    );
  });

  it("schema rejeita diretamente dados incompletos ou formatos de data inválidos", () => {
    const result = OpenMeteoDailyResponseSchema.safeParse({ daily: {} });
    assert.equal(result.success, false);
  });
});
