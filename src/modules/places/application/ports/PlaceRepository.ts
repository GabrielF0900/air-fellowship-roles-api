import type {
  PlaceCategory,
  PlaceDocument,
  CreatePlaceInput,
  UpdatePlaceInput,
  PlaceFilters,
} from "../../domain/Place.js";

export interface UpdatePlaceCondition {
  /**
   * Atomic condition: the document will only be updated if its `lastEditedAt`
   * is strictly earlier than this timestamp or was never set before.
   */
  notEditedSince?: Date;
}

export interface PlaceRepository {
  create(input: CreatePlaceInput): Promise<PlaceDocument>;
  findById(id: string): Promise<PlaceDocument | null>;
  findAll(
    filters?: PlaceFilters,
  ): Promise<{ data: PlaceDocument[]; total: number }>;
  findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
    category: PlaceCategory,
  ): Promise<PlaceDocument[]>;
  update(
    id: string,
    input: UpdatePlaceInput,
    condition?: UpdatePlaceCondition,
  ): Promise<PlaceDocument | null>;
  delete(id: string): Promise<boolean>;
}
