import { Collection, type Db, type Filter, ObjectId } from "mongodb";
import { getDb } from "../../../shared/database/mongoClient.js";
import type {
  PlaceCategory,
  PlaceDocument,
  CreatePlaceInput,
  UpdatePlaceInput,
  PlaceFilters,
} from "../domain/Place.js";
import type {
  PlaceRepository,
  UpdatePlaceCondition,
} from "../application/ports/PlaceRepository.js";

export class MongoPlaceRepository implements PlaceRepository {
  private _collection: Collection<PlaceDocument> | null = null;
  private readonly getDbFn: () => Db;
  private indexEnsured = false;

  constructor(dbOrGetter: Db | (() => Db) = getDb) {
    if (typeof dbOrGetter === "function") {
      this.getDbFn = dbOrGetter;
    } else {
      this.getDbFn = () => dbOrGetter;
    }
  }

  private get collection(): Collection<PlaceDocument> {
    if (!this._collection) {
      this._collection = this.getDbFn().collection<PlaceDocument>("places");
    }
    return this._collection;
  }

  /**
   * Ensures the mandatory 2dsphere index on `location` is created.
   * Throws if index creation fails, ensuring the infrastructure is verified.
   */
  async ensureIndexes(): Promise<void> {
    if (this.indexEnsured) return;
    await this.collection.createIndex(
      { location: "2dsphere" },
      { name: "places_location_2dsphere" },
    );
    this.indexEnsured = true;
  }

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------

  async create(input: CreatePlaceInput): Promise<PlaceDocument> {
    await this.ensureIndexes();
    const now = new Date();
    const doc: Omit<PlaceDocument, "_id"> = {
      name: input.name,
      description: input.description,
      category: input.category,
      environment: input.environment,
      location: input.location,
      tags: input.tags,
      createdAt: now,
      updatedAt: now,
    };

    const result = await this.collection.insertOne(doc as PlaceDocument);
    return { _id: result.insertedId, ...doc } as PlaceDocument;
  }

  // ---------------------------------------------------------------------------
  // findById
  // ---------------------------------------------------------------------------

  async findById(id: string): Promise<PlaceDocument | null> {
    if (!ObjectId.isValid(id)) return null;

    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    return doc ?? null;
  }

  // ---------------------------------------------------------------------------
  // findAll
  // ---------------------------------------------------------------------------

  async findAll(
    filters?: PlaceFilters,
  ): Promise<{ data: PlaceDocument[]; total: number }> {
    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;

    const query: Partial<Record<string, unknown>> = {};
    if (filters?.category) query["category"] = filters.category;
    if (filters?.environment) query["environment"] = filters.environment;

    const [data, total] = await Promise.all([
      this.collection.find(query).skip(skip).limit(limit).toArray(),
      this.collection.countDocuments(query),
    ]);

    return { data, total };
  }

  // ---------------------------------------------------------------------------
  // findNearby — geospatial query using $nearSphere
  // ---------------------------------------------------------------------------

  async findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
    category: PlaceCategory,
  ): Promise<PlaceDocument[]> {
    await this.ensureIndexes();
    const radiusRadians = radiusMeters / 6_378_137; // Earth radius in metres

    const docs = await this.collection
      .find({
        category,
        location: {
          $geoWithin: {
            $centerSphere: [[lon, lat], radiusRadians],
          },
        },
      })
      .toArray();

    return docs;
  }

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------

  async update(
    id: string,
    input: UpdatePlaceInput,
    condition?: UpdatePlaceCondition,
  ): Promise<PlaceDocument | null> {
    if (!ObjectId.isValid(id)) return null;

    const now = new Date();
    const filter: Record<string, unknown> = { _id: new ObjectId(id) };

    if (condition?.notEditedSince) {
      filter["$or"] = [
        { lastEditedAt: { $exists: false } },
        { lastEditedAt: { $lt: condition.notEditedSince } },
      ];
    }

    const $set: Partial<PlaceDocument> & Record<string, unknown> = {
      updatedAt: now,
      lastEditedAt: now,
    };

    if (input.name !== undefined) $set["name"] = input.name;
    if (input.description !== undefined)
      $set["description"] = input.description;
    if (input.category !== undefined) $set["category"] = input.category;
    if (input.environment !== undefined)
      $set["environment"] = input.environment;
    if (input.location !== undefined) $set["location"] = input.location;
    if (input.tags !== undefined) $set["tags"] = input.tags;

    const result = await this.collection.findOneAndUpdate(
      filter as Filter<PlaceDocument>,
      { $set },
      { returnDocument: "after" },
    );

    return result ?? null;
  }

  // ---------------------------------------------------------------------------
  // delete
  // ---------------------------------------------------------------------------

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;

    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }
}
