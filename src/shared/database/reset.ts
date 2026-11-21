import "dotenv/config";
import { connectToDatabase, closeDatabase } from "./mongoClient.js";
import { MongoPlaceRepository } from "../../modules/places/infrastructure/MongoPlaceRepository.js";
import { MongoWeatherCacheRepository } from "../../modules/weather/infrastructure/MongoWeatherCacheRepository.js";

async function reset(): Promise<void> {
  const db = await connectToDatabase();

  const placesResult = await db.collection("places").deleteMany({});
  const weatherResult = await db.collection("weather_cache").deleteMany({});

  const placesRepo = new MongoPlaceRepository(db);
  await placesRepo.ensureIndexes();

  const weatherRepo = new MongoWeatherCacheRepository(db);
  await weatherRepo.ensureIndexes();

  console.info("--------------------------------------------------");
  console.info("✅ BANCO DE DADOS RESETADO COM SUCESSO!");
  console.info(`🗑️  Locais removidos: ${placesResult.deletedCount}`);
  console.info(`🗑️  Cache de clima removido: ${weatherResult.deletedCount}`);
  console.info("📐 Índices 2dsphere e TTL recriados com sucesso.");
  console.info("--------------------------------------------------");

  await closeDatabase();
}

reset().catch((error) => {
  console.error("Erro ao resetar o banco:", error);
  process.exit(1);
});
