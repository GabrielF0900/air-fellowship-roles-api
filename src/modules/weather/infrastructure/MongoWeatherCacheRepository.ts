import { Collection, type Db } from "mongodb";
import { getDb } from "../../../shared/database/mongoClient.js";
import { env } from "../../../config/env.js";
import type { WeatherForecast } from "../domain/Weather.js";
import type { WeatherCacheRepository } from "../application/ports/WeatherPorts.js";

// ---------------------------------------------------------------------------
// Cache document shape
// ---------------------------------------------------------------------------

interface WeatherCacheDocument {
  _id: string; // key: "${lat.toFixed(2)}_${lon.toFixed(2)}"
  lat: number;
  lon: number;
  forecast: WeatherForecast;
  createdAt: Date;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class MongoWeatherCacheRepository implements WeatherCacheRepository {
  private _collection: Collection<WeatherCacheDocument> | null = null;
  private readonly getDbFn: () => Db;
  private indexEnsured = false;

  constructor(dbOrGetter: Db | (() => Db) = getDb) {
    if (typeof dbOrGetter === "function") {
      this.getDbFn = dbOrGetter;
    } else {
      this.getDbFn = () => dbOrGetter;
    }
  }

  private get collection(): Collection<WeatherCacheDocument> {
    if (!this._collection) {
      this._collection =
        this.getDbFn().collection<WeatherCacheDocument>("weather_cache");
    }
    return this._collection;
  }

  // ---------------------------------------------------------------------------
  // Public interface
  // ---------------------------------------------------------------------------

  async get(lat: number, lon: number): Promise<WeatherForecast | null> {
    await this.ensureIndex();
    const doc = await this.collection.findOne({ _id: this.cacheKey(lat, lon) });
    return doc?.forecast ?? null;
  }

  async set(
    lat: number,
    lon: number,
    forecast: WeatherForecast,
  ): Promise<void> {
    await this.ensureIndex();
    const key = this.cacheKey(lat, lon);
    const doc: WeatherCacheDocument = {
      _id: key,
      lat,
      lon,
      forecast,
      createdAt: new Date(),
    };

    await this.collection.replaceOne({ _id: key }, doc, { upsert: true });
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private cacheKey(lat: number, lon: number): string {
    return `${lat.toFixed(2)}_${lon.toFixed(2)}`;
  }

  /**
   * Ensures the TTL index on `createdAt` exists.
   * Idempotent — only runs once per repository instance.
   */
  private async ensureIndex(): Promise<void> {
    if (this.indexEnsured) return;
    try {
      await this.collection.createIndex(
        { createdAt: 1 },
        {
          expireAfterSeconds: env.WEATHER_CACHE_TTL_SECONDS,
          name: "weather_cache_ttl",
        },
      );
      this.indexEnsured = true;
    } catch {
      // Best-effort index creation
    }
  }
}
