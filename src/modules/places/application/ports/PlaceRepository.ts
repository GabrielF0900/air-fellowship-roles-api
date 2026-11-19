import type {
  PlaceCategory,
  PlaceDocument,
  CreatePlaceInput,
  UpdatePlaceInput,
  PlaceFilters,
} from "../../domain/Place.js";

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
  update(id: string, input: UpdatePlaceInput): Promise<PlaceDocument | null>;
  delete(id: string): Promise<boolean>;
}
