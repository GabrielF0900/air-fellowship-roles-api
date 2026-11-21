import { z } from "zod";
import { PLACE_CATEGORIES, PLACE_ENVIRONMENTS } from "../../domain/Place.js";

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

export const CreatePlaceSchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    shortDescription: z.string().trim().min(10).max(500).optional(),
    description: z.string().trim().min(10).max(500).optional(),
    category: z.enum(PLACE_CATEGORIES),
    environment: z.enum(PLACE_ENVIRONMENTS),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  })
  .refine(
    (data) =>
      data.shortDescription !== undefined || data.description !== undefined,
    {
      message:
        "Either 'shortDescription' or 'description' must be provided (10-500 characters)",
      path: ["shortDescription"],
    },
  );

export type CreatePlaceBody = z.infer<typeof CreatePlaceSchema>;

// ---------------------------------------------------------------------------
// Update — all fields optional, but at least one must be present
// ---------------------------------------------------------------------------

export const UpdatePlaceSchema = z
  .object({
    name: z.string().trim().min(3).max(100).optional(),
    shortDescription: z.string().trim().min(10).max(500).optional(),
    description: z.string().trim().min(10).max(500).optional(),
    category: z.enum(PLACE_CATEGORIES).optional(),
    environment: z.enum(PLACE_ENVIRONMENTS).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lon: z.number().min(-180).max(180).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  })
  .refine(
    (data) =>
      (data.lat === undefined && data.lon === undefined) ||
      (data.lat !== undefined && data.lon !== undefined),
    {
      message:
        "Both 'lat' and 'lon' must be provided together when updating coordinates",
      path: ["lat"],
    },
  );

export type UpdatePlaceBody = z.infer<typeof UpdatePlaceSchema>;

// ---------------------------------------------------------------------------
// List query parameters
// ---------------------------------------------------------------------------

export const ListPlacesQuerySchema = z.object({
  category: z.enum(PLACE_CATEGORIES).optional(),
  environment: z.enum(PLACE_ENVIRONMENTS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListPlacesQuery = z.infer<typeof ListPlacesQuerySchema>;
