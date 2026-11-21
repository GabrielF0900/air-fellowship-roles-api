import { type ObjectId } from "mongodb";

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

export function isCategoryEnvironmentCompatible(
  category: PlaceCategory,
  environment: PlaceEnvironment,
): boolean {
  return (CATEGORY_ENVIRONMENT_MAP[category] as readonly string[]).includes(
    environment,
  );
}

export interface GeoJsonPoint {
  type: "Point";
  coordinates: [longitude: number, latitude: number];
}

export interface PlaceDocument {
  _id: ObjectId;
  name: string;
  description?: string;
  category: PlaceCategory;
  environment: PlaceEnvironment;
  location: GeoJsonPoint;
  tags?: string[];
  lastEditedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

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

export const categoryEnvironmentMap = CATEGORY_ENVIRONMENT_MAP;

export interface PlaceFilters {
  category?: PlaceCategory;
  environment?: PlaceEnvironment;
  page?: number;
  limit?: number;
}
