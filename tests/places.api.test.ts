import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import express from "express";
import { ObjectId } from "mongodb";
import { PlaceController } from "../src/modules/places/presentation/PlaceController.js";
import { WeatherController } from "../src/modules/weather/presentation/WeatherController.js";
import { CreatePlaceUseCase } from "../src/modules/places/application/CreatePlaceUseCase.js";
import { GetPlaceByIdUseCase } from "../src/modules/places/application/GetPlaceByIdUseCase.js";
import { ListPlacesUseCase } from "../src/modules/places/application/ListPlacesUseCase.js";
import { UpdatePlaceUseCase } from "../src/modules/places/application/UpdatePlaceUseCase.js";
import { DeletePlaceUseCase } from "../src/modules/places/application/DeletePlaceUseCase.js";
import { GetWeatherForecastUseCase } from "../src/modules/weather/application/GetWeatherForecastUseCase.js";
import { errorHandler } from "../src/shared/middlewares/errorHandler.js";
import { openApiSpec } from "../src/docs/openapi.js";
import type {
  PlaceRepository,
  UpdatePlaceCondition,
} from "../src/modules/places/application/ports/PlaceRepository.js";
import type {
  CreatePlaceInput,
  PlaceCategory,
  PlaceDocument,
  PlaceFilters,
  UpdatePlaceInput,
} from "../src/modules/places/domain/Place.js";
import type {
  WeatherCacheRepository,
  WeatherService,
} from "../src/modules/weather/application/ports/WeatherPorts.js";
import type { WeatherForecast } from "../src/modules/weather/domain/Weather.js";

// ---------------------------------------------------------------------------
// In-Memory Repository
// ---------------------------------------------------------------------------

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

class InMemoryPlaceRepository implements PlaceRepository {
  public places: PlaceDocument[] = [];

  async create(input: CreatePlaceInput): Promise<PlaceDocument> {
    const now = new Date();
    const doc: PlaceDocument = {
      _id: new ObjectId(),
      name: input.name,
      description: input.description,
      category: input.category,
      environment: input.environment,
      location: input.location,
      tags: input.tags,
      createdAt: now,
      updatedAt: now,
    };
    this.places.push(doc);
    return doc;
  }

  async findById(id: string): Promise<PlaceDocument | null> {
    return this.places.find((p) => p._id.toString() === id) ?? null;
  }

  async findAll(
    filters?: PlaceFilters,
  ): Promise<{ data: PlaceDocument[]; total: number }> {
    let result = [...this.places];
    if (filters?.category) {
      result = result.filter((p) => p.category === filters.category);
    }
    if (filters?.environment) {
      result = result.filter((p) => p.environment === filters.environment);
    }
    const total = result.length;
    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;
    const data = result.slice(skip, skip + limit);
    return { data, total };
  }

  async findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
    category: PlaceCategory,
  ): Promise<PlaceDocument[]> {
    return this.places.filter((p) => {
      if (p.category !== category) return false;
      const [cLon, cLat] = p.location.coordinates;
      return haversineMeters(lat, lon, cLat, cLon) <= radiusMeters;
    });
  }

  async update(
    id: string,
    input: UpdatePlaceInput,
    condition?: UpdatePlaceCondition,
  ): Promise<PlaceDocument | null> {
    const index = this.places.findIndex((p) => p._id.toString() === id);
    if (index === -1) return null;

    const existing = this.places[index];
    if (condition?.notEditedSince && existing.lastEditedAt) {
      if (existing.lastEditedAt >= condition.notEditedSince) {
        return null;
      }
    }

    const updated: PlaceDocument = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.environment !== undefined
        ? { environment: input.environment }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.lastEditedAt !== undefined
        ? { lastEditedAt: input.lastEditedAt }
        : {}),
      updatedAt: new Date(),
    };
    this.places[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const before = this.places.length;
    this.places = this.places.filter((p) => p._id.toString() !== id);
    return this.places.length < before;
  }
}

class MockWeatherService implements WeatherService {
  async getForecast(): Promise<WeatherForecast> {
    return {
      date: "2026-11-19",
      precipitation: { sum: 0, probability: 0, unit: "mm" },
      temperature: { max: 25, min: 18, unit: "°C" },
      sunrise: "2026-11-19T05:12",
      sunset: "2026-11-19T18:43",
      attribution:
        "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/",
    };
  }
}

class MockWeatherCache implements WeatherCacheRepository {
  async get(): Promise<WeatherForecast | null> {
    return null;
  }
  async set(): Promise<void> {}
}

// ---------------------------------------------------------------------------
// HTTP Server Test Setup
// ---------------------------------------------------------------------------

describe("Places HTTP REST API Integration", () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const repo = new InMemoryPlaceRepository();
    const weatherService = new MockWeatherService();
    const weatherCache = new MockWeatherCache();

    const createPlace = new CreatePlaceUseCase(repo);
    const getPlace = new GetPlaceByIdUseCase(repo);
    const listPlaces = new ListPlacesUseCase(repo);
    const updatePlace = new UpdatePlaceUseCase(repo);
    const deletePlace = new DeletePlaceUseCase(repo);
    const getWeather = new GetWeatherForecastUseCase(
      weatherService,
      weatherCache,
    );

    const placeController = new PlaceController(
      createPlace,
      listPlaces,
      getPlace,
      updatePlace,
      deletePlace,
    );
    const weatherController = new WeatherController(getPlace, getWeather);

    const testApp = express();
    testApp.use(express.json());

    // API Routes
    testApp.post("/places", placeController.create);
    testApp.get("/places", placeController.list);
    testApp.get("/places/:id", placeController.getById);
    testApp.patch("/places/:id", placeController.update);
    testApp.delete("/places/:id", placeController.delete);
    testApp.get("/places/:id/weather", weatherController.getForecast);
    testApp.get("/api/docs/json", (_req, res) => res.json(openApiSpec));

    testApp.use(errorHandler);

    server = createServer(testApp);
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it("GET /api/docs/json returns valid OpenAPI 3.1 schema", async () => {
    const res = await fetch(`${baseUrl}/api/docs/json`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    assert.equal(body.openapi, "3.1.0");
    assert.ok(body.paths["/places"]);
  });

  it("POST /places creates a valid place (RN-01)", async () => {
    const payload = {
      name: "Parque do Carmo",
      shortDescription: "Grande parque urbano na zona leste de São Paulo.",
      category: "park",
      environment: "urban",
      lat: -23.582,
      lon: -46.467,
    };

    const res = await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 201);
    const body = (await res.json()) as {
      id: string;
      name: string;
      category: string;
    };
    assert.ok(body.id);
    assert.equal(body.name, "Parque do Carmo");
    assert.equal(body.category, "park");
  });

  it("POST /places returns 422 on invalid category-environment pairing", async () => {
    const payload = {
      name: "Trilha Incompatível",
      shortDescription: "Tentando criar trilha em ambiente urbano.",
      category: "trail", // trail is only nature
      environment: "urban",
      lat: -23.5,
      lon: -46.5,
    };

    const res = await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 422);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, "VALIDATION_ERROR");
  });

  it("POST /places returns 409 on duplicate place nearby (RN-03)", async () => {
    // Cadastra primeiro local
    await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Cachoeira da Fumaça",
        shortDescription: "Cachoeira impressionante com grande queda dágua.",
        category: "waterfall",
        environment: "nature",
        lat: -12.6,
        lon: -41.45,
      }),
    });

    // Tenta cadastrar o mesmo parque/cachoeira com nome parecido a 30m
    const res = await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Cachoeira Fumaça",
        shortDescription: "Outra tentativa de cadastro do mesmo local.",
        category: "waterfall",
        environment: "nature",
        lat: -12.6002,
        lon: -41.4502,
      }),
    });

    assert.equal(res.status, 409);
    const body = (await res.json()) as {
      error: { code: string; message: string };
    };
    assert.equal(body.error.code, "CONFLICT");
    assert.match(body.error.message, /already exists nearby/);
  });

  it("GET /places lists places with pagination and filtering (RN-02)", async () => {
    const res = await fetch(`${baseUrl}/places?page=1&limit=10`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { data: unknown[]; total: number };
    assert.ok(Array.isArray(body.data));
    assert.ok(body.total >= 2);
  });

  it("GET /places/:id and PATCH /places/:id and DELETE /places/:id lifecycle (RN-02, RN-04, RN-05, RN-06)", async () => {
    // 1. Cadastra
    const createRes = await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Praia Vermelha",
        shortDescription: "Praia tranquila aos pés do morro.",
        category: "beach",
        environment: "nature",
        lat: -22.955,
        lon: -43.164,
      }),
    });
    const created = (await createRes.json()) as { id: string };
    const id = created.id;

    // 2. Consulta (RN-02)
    const getRes = await fetch(`${baseUrl}/places/${id}`);
    assert.equal(getRes.status, 200);

    // 3. Edita primeira vez no dia -> 200 (RN-04)
    const patchRes1 = await fetch(`${baseUrl}/places/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shortDescription: "Praia tranquila aos pés do Pão de Açúcar.",
      }),
    });
    assert.equal(patchRes1.status, 200);
    const patched = (await patchRes1.json()) as { shortDescription: string };
    assert.equal(
      patched.shortDescription,
      "Praia tranquila aos pés do Pão de Açúcar.",
    );

    // 4. Edita segunda vez no mesmo dia -> 400 (RN-05)
    const patchRes2 = await fetch(`${baseUrl}/places/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Praia Vermelha da Urca",
      }),
    });
    assert.equal(patchRes2.status, 400);

    // 5. Consulta previsão do tempo (RN-07)
    const weatherRes = await fetch(`${baseUrl}/places/${id}/weather`);
    assert.equal(weatherRes.status, 200);
    const weather = (await weatherRes.json()) as {
      attribution: string;
      temperature: unknown;
    };
    assert.match(weather.attribution, /Open-Meteo/);

    // 6. Exclui o local (RN-06)
    const delRes = await fetch(`${baseUrl}/places/${id}`, { method: "DELETE" });
    assert.equal(delRes.status, 204);

    // 7. Confere que não existe mais -> 404
    const getDeletedRes = await fetch(`${baseUrl}/places/${id}`);
    assert.equal(getDeletedRes.status, 404);
  });

  it("PATCH /places/:id rejects partial coordinates when only lat or lon is provided (422)", async () => {
    const createRes = await fetch(`${baseUrl}/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Mirante da Cidade",
        shortDescription: "Mirante com visão panorâmica incrível.",
        category: "viewpoint",
        environment: "urban",
        lat: -22.95,
        lon: -43.19,
      }),
    });
    const created = (await createRes.json()) as { id: string };

    // Envia lat sem lon -> 422
    const patchRes1 = await fetch(`${baseUrl}/places/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lat: -22.96,
      }),
    });
    assert.equal(patchRes1.status, 422);

    // Envia lon sem lat -> 422
    const patchRes2 = await fetch(`${baseUrl}/places/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lon: -43.2,
      }),
    });
    assert.equal(patchRes2.status, 422);
  });
});
