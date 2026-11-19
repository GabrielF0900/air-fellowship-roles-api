import { type ObjectId } from "mongodb";

// ---------------------------------------------------------------------------
// Enums & literals
// ---------------------------------------------------------------------------

export const PLACE_CATEGORIES = [
  "trail",
  "waterfall",
  "peak",
  "camp_site",
  "viewpoint",
  "beach",
  "nature_reserve",
  "lake",
  "park",
  "botanical_garden",
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const PLACE_ENVIRONMENTS = ["nature", "urban"] as const;

export type PlaceEnvironment = (typeof PLACE_ENVIRONMENTS)[number];

// ---------------------------------------------------------------------------
// Category ↔ environment compatibility map
// ---------------------------------------------------------------------------

export const CATEGORY_ENVIRONMENT_MAP: Record<
  PlaceCategory,
  readonly PlaceEnvironment[]
> = {
  trail: ["nature"],
  waterfall: ["nature"],
  peak: ["nature"],
  camp_site: ["nature"],
  viewpoint: ["nature", "urban"],
  beach: ["nature", "urban"],
  nature_reserve: ["nature", "urban"],
  lake: ["nature", "urban"],
  park: ["urban"],
  botanical_garden: ["urban"],
};

/**
 * Returns true when the given environment is compatible with the category.
 */
export function isCategoryEnvironmentCompatible(
  category: PlaceCategory,
  environment: PlaceEnvironment,
): boolean {
  return (CATEGORY_ENVIRONMENT_MAP[category] as readonly string[]).includes(
    environment,
  );
}

// ---------------------------------------------------------------------------
// GeoJSON helpers
// ---------------------------------------------------------------------------

export interface GeoJsonPoint {
  type: "Point";
  coordinates: [longitude: number, latitude: number];
}

// ---------------------------------------------------------------------------
// MongoDB document
// ---------------------------------------------------------------------------

export interface PlaceDocument {
  _id: ObjectId;
  name: string;
  description?: string;
  category: PlaceCategory;
  environment: PlaceEnvironment;
  location: GeoJsonPoint;
  /** Tags for free-text search and filtering */
  tags?: string[];
  lastEditedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ---------------------------------------------------------------------------
// Application-layer inputs
// ---------------------------------------------------------------------------

export interface CreatePlaceInput {
  name: string;
  description?: string;
  category: PlaceCategory;
  environment: PlaceEnvironment;
  location: GeoJsonPoint;
  tags?: string[];
}

export interface UpdatePlaceInput {
  name?: string;
  description?: string;
  category?: PlaceCategory;
  environment?: PlaceEnvironment;
  location?: GeoJsonPoint;
  tags?: string[];
  lastEditedAt?: Date;
}

// ---------------------------------------------------------------------------
// Lowercase alias for ergonomic usage
// ---------------------------------------------------------------------------

/** Alias of {@link CATEGORY_ENVIRONMENT_MAP} */
export const categoryEnvironmentMap = CATEGORY_ENVIRONMENT_MAP;

// ---------------------------------------------------------------------------
// Query filters
// ---------------------------------------------------------------------------

export interface PlaceFilters {
  category?: PlaceCategory;
  environment?: PlaceEnvironment;
  page?: number;
  limit?: number;
}
