import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { MongoClient, type Db } from "mongodb";
import { MongoPlaceRepository } from "../../src/modules/places/infrastructure/MongoPlaceRepository.js";
import { MongoWeatherCacheRepository } from "../../src/modules/weather/infrastructure/MongoWeatherCacheRepository.js";
import { CreatePlaceUseCase } from "../../src/modules/places/application/CreatePlaceUseCase.js";
import { UpdatePlaceUseCase } from "../../src/modules/places/application/UpdatePlaceUseCase.js";
import {
  ConflictError,
  BadRequestError,
} from "../../src/shared/errors/AppError.js";
import type { WeatherForecast } from "../../src/modules/weather/domain/Weather.js";

const TEST_MONGODB_URI =
  process.env["MONGODB_URI"] ||
  "mongodb://gabrielf0900:10668889730@localhost:27017/airdesafio_integration_test?authSource=admin";
const TEST_DB_NAME = "airdesafio_integration_test";

describe("MongoDB Real Integration Tests", () => {
  let client: MongoClient;
  let db: Db;
  let placesRepo: MongoPlaceRepository;
  let weatherCacheRepo: MongoWeatherCacheRepository;
  let isMongoAvailable = false;

  before(async () => {
    try {
      client = new MongoClient(TEST_MONGODB_URI, {
        serverSelectionTimeoutMS: 3000,
      });
      await client.connect();
      db = client.db(TEST_DB_NAME);
      placesRepo = new MongoPlaceRepository(db);
      weatherCacheRepo = new MongoWeatherCacheRepository(db);
      isMongoAvailable = true;

      // Clean test database before running
      await db.collection("places").deleteMany({});
      await db.collection("weather_cache").deleteMany({});
    } catch (err) {
      console.warn(
        "⚠️ MongoDB real não disponível para testes de integração. Pulando suíte:",
        (err as Error).message,
      );
      isMongoAvailable = false;
    }
  });

  after(async () => {
    if (isMongoAvailable && client) {
      // Clean up test data and close connection
      try {
        await db.collection("places").deleteMany({});
        await db.collection("weather_cache").deleteMany({});
        await client.close();
      } catch {
        /* ignore close errors */
      }
    }
  });

  // ---------------------------------------------------------------------------
  // A. Persistência de Locais (CRUD Real no MongoDB)
  // ---------------------------------------------------------------------------
  describe("A. Persistência de locais (CRUD no MongoDB real)", () => {
    it("insere, busca por ID, lista, atualiza e remove um local no banco real", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      // 1. Inserção
      const created = await placesRepo.create({
        name: "Parque das Águas Reais",
        description: "Belo parque urbano para testes reais no banco.",
        category: "park",
        environment: "urban",
        location: {
          type: "Point",
          coordinates: [-46.6576, -23.5874],
        },
      });

      assert.ok(created._id);
      assert.equal(created.name, "Parque das Águas Reais");

      // 2. Consulta por ID
      const found = await placesRepo.findById(created._id.toString());
      assert.ok(found);
      assert.equal(found.name, "Parque das Águas Reais");
      assert.equal(found.category, "park");

      // 3. Listagem
      const list = await placesRepo.findAll({ category: "park", limit: 10 });
      assert.ok(list.total >= 1);
      assert.ok(
        list.data.some((p) => p._id.toString() === created._id.toString()),
      );

      // 4. Atualização
      const updated = await placesRepo.update(created._id.toString(), {
        name: "Parque das Águas Reais Renovado",
      });
      assert.ok(updated);
      assert.equal(updated.name, "Parque das Águas Reais Renovado");

      // 5. Exclusão física
      const deleted = await placesRepo.delete(created._id.toString());
      assert.equal(deleted, true);

      const afterDelete = await placesRepo.findById(created._id.toString());
      assert.equal(afterDelete, null);
    });
  });

  // ---------------------------------------------------------------------------
  // B. Geolocalização e Índice 2dsphere Real
  // ---------------------------------------------------------------------------
  describe("B. Geolocalização e índice 2dsphere", () => {
    it("garante a criação e presença do índice 2dsphere na coleção places", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      await placesRepo.ensureIndexes();
      const indexes = await db.collection("places").indexes();
      const has2dsphere = indexes.some(
        (idx) =>
          idx.name === "places_location_2dsphere" ||
          (idx.key && idx.key["location"] === "2dsphere"),
      );
      assert.ok(
        has2dsphere,
        "O índice places_location_2dsphere deve existir no MongoDB",
      );
    });

    it("armazena GeoJSON Point na ordem [lon, lat] e executa busca por proximidade ($geoWithin / $centerSphere)", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      // Cria local base em São Paulo: lon -46.6576, lat -23.5874
      const p1 = await placesRepo.create({
        name: "Praça do Pôr do Sol",
        description: "Praça com vista ampla em Pinheiros.",
        category: "viewpoint",
        environment: "urban",
        location: {
          type: "Point",
          coordinates: [-46.7029, -23.5539], // [longitude, latitude]
        },
      });

      // Confirma que a ordem armazenada no MongoDB é [lon, lat]
      const rawDoc = await db.collection("places").findOne({ _id: p1._id });
      assert.deepEqual(rawDoc?.location?.coordinates, [-46.7029, -23.5539]);
      assert.equal(rawDoc?.location?.type, "Point");

      // Busca por locais da mesma categoria a até 500 metros
      const nearby = await placesRepo.findNearby(
        -23.5539,
        -46.7029,
        500,
        "viewpoint",
      );
      assert.ok(nearby.length >= 1);
      assert.equal(nearby[0]?._id.toString(), p1._id.toString());

      // Busca longe (50 km de distância) -> não deve retornar
      const farAway = await placesRepo.findNearby(
        -22.95,
        -43.16,
        500,
        "viewpoint",
      );
      assert.equal(
        farAway.some((p) => p._id.toString() === p1._id.toString()),
        false,
      );
    });

    it("RN-03: Rejeita duplicata próxima (raio <= 100m) no MongoDB real", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      const createUseCase = new CreatePlaceUseCase(placesRepo);

      // Cadastra local original
      await createUseCase.execute({
        name: "Mirante da Bela Vista",
        description: "Vista panorâmica da cidade.",
        category: "viewpoint",
        environment: "urban",
        location: {
          type: "Point",
          coordinates: [-46.65, -23.56],
        },
      });

      // Tenta cadastrar local semelhante a ~30m de distância
      await assert.rejects(
        async () => {
          await createUseCase.execute({
            name: "Mirante Bela Vista",
            description: "Mesmo mirante com pequena variação de nome.",
            category: "viewpoint",
            environment: "urban",
            location: {
              type: "Point",
              coordinates: [-46.6502, -23.5601],
            },
          });
        },
        (err: unknown) => {
          assert.ok(err instanceof ConflictError);
          assert.match(err.message, /already exists nearby/);
          return true;
        },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // C. RN-05 — Limite Diário Atômico sob Concorrência Real no MongoDB
  // ---------------------------------------------------------------------------
  describe("C. RN-05 — Limite diário de edição atômico sob concorrência real", () => {
    it("comprova que requisições concorrentes no MongoDB real respeitam o limite de 1 edição por dia", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      const updateUseCase = new UpdatePlaceUseCase(placesRepo);

      const place = await placesRepo.create({
        name: "Pico Real de Teste Concorrente",
        description: "Local criado para validar atomicidade no MongoDB.",
        category: "peak",
        environment: "nature",
        location: {
          type: "Point",
          coordinates: [-44.6, -22.3],
        },
      });

      const id = place._id.toString();

      // Dispara 2 edições simultâneas reais contra o MongoDB via Promise.allSettled
      const [res1, res2] = await Promise.allSettled([
        updateUseCase.execute(id, { description: "Atualização Concorrente A" }),
        updateUseCase.execute(id, { description: "Atualização Concorrente B" }),
      ]);

      const fulfilled = [res1, res2].filter((r) => r.status === "fulfilled");
      const rejected = [res1, res2].filter((r) => r.status === "rejected");

      // No MongoDB real, exatamente UMA deve ser aprovada e a outra deve ser rejeitada pela condição atômica
      assert.equal(
        fulfilled.length,
        1,
        "Exatamente uma requisição concorrente deve ser bem-sucedida",
      );
      assert.equal(
        rejected.length,
        1,
        "A requisição concorrente duplicada deve ser rejeitada",
      );

      const rejectionReason = (rejected[0] as PromiseRejectedResult)
        .reason as Error;
      assert.ok(rejectionReason instanceof BadRequestError);
      assert.match(rejectionReason.message, /already been edited today/);
    });
  });

  // ---------------------------------------------------------------------------
  // D. Cache Meteorológico e Índice TTL Real
  // ---------------------------------------------------------------------------
  describe("D. Cache meteorológico e índice TTL no MongoDB real", () => {
    it("persiste previsão, consulta por chave e valida a configuração do índice TTL", async (t) => {
      if (!isMongoAvailable) return t.skip("MongoDB indisponível");

      const mockForecast: WeatherForecast = {
        date: "2026-11-19",
        temperature: { max: 27.5, min: 19.2, unit: "°C" },
        precipitation: { sum: 0.5, probability: 20, unit: "mm" },
        sunrise: "2026-11-19T05:12",
        sunset: "2026-11-19T18:43",
        attribution:
          "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/",
      };

      // 1. Grava no cache
      await weatherCacheRepo.set(-23.5874, -46.6576, mockForecast);

      // 2. Consulta do cache com coordenadas ligeiramente diferentes (arredondamento a 2 casas)
      const cached = await weatherCacheRepo.get(-23.589, -46.658);
      assert.ok(cached);
      assert.equal(cached.temperature.max, 27.5);
      assert.equal(cached.precipitation.probability, 20);

      // 3. Verifica índice TTL na coleção weather_cache
      await weatherCacheRepo.ensureIndexes();
      const indexes = await db.collection("weather_cache").indexes();
      const ttlIndex = indexes.find((idx) => idx.name === "weather_cache_ttl");

      assert.ok(
        ttlIndex,
        "O índice weather_cache_ttl deve existir na coleção weather_cache",
      );
      assert.equal(
        ttlIndex.expireAfterSeconds,
        3600,
        "O índice TTL deve estar configurado para expirar após 3600 segundos (1 hora)",
      );
    });
  });
});
