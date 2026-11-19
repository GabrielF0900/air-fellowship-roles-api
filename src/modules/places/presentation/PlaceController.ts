import type { NextFunction, Request, Response } from "express";
import type { CreatePlaceUseCase } from "../application/CreatePlaceUseCase.js";
import type { GetPlaceByIdUseCase } from "../application/GetPlaceByIdUseCase.js";
import type { ListPlacesUseCase } from "../application/ListPlacesUseCase.js";
import type { UpdatePlaceUseCase } from "../application/UpdatePlaceUseCase.js";
import type { DeletePlaceUseCase } from "../application/DeletePlaceUseCase.js";
import type {
  CreatePlaceInput,
  PlaceDocument,
  UpdatePlaceInput,
} from "../domain/Place.js";
import {
  CreatePlaceSchema,
  ListPlacesQuerySchema,
  UpdatePlaceSchema,
} from "./schemas/PlaceSchemas.js";

function formatPlace(place: PlaceDocument) {
  return {
    id: place._id.toString(),
    _id: place._id.toString(),
    name: place.name,
    shortDescription: place.description ?? "",
    description: place.description ?? "",
    category: place.category,
    environment: place.environment,
    location: place.location,
    ...(place.tags ? { tags: place.tags } : {}),
    ...(place.lastEditedAt
      ? { lastEditedAt: place.lastEditedAt.toISOString() }
      : {}),
    createdAt: place.createdAt.toISOString(),
    updatedAt: place.updatedAt.toISOString(),
  };
}

export class PlaceController {
  constructor(
    private readonly createUseCase: CreatePlaceUseCase,
    private readonly listUseCase: ListPlacesUseCase,
    private readonly getByIdUseCase: GetPlaceByIdUseCase,
    private readonly updateUseCase: UpdatePlaceUseCase,
    private readonly deleteUseCase: DeletePlaceUseCase,
  ) {}

  // ---------------------------------------------------------------------------
  // POST /places
  // ---------------------------------------------------------------------------

  create = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = CreatePlaceSchema.parse(req.body);

      const input: CreatePlaceInput = {
        name: parsed.name,
        description: parsed.shortDescription ?? parsed.description,
        category: parsed.category,
        environment: parsed.environment,
        location: {
          type: "Point",
          coordinates: [parsed.lon, parsed.lat],
        },
      };

      const place = await this.createUseCase.execute(input);
      res.status(201).json(formatPlace(place));
    } catch (error) {
      next(error);
    }
  };

  // ---------------------------------------------------------------------------
  // GET /places
  // ---------------------------------------------------------------------------

  list = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = ListPlacesQuerySchema.parse(req.query);

      const result = await this.listUseCase.execute({
        category: parsed.category,
        environment: parsed.environment,
        page: parsed.page,
        limit: parsed.limit,
      });

      res.status(200).json({
        ...result,
        data: result.data.map(formatPlace),
      });
    } catch (error) {
      next(error);
    }
  };

  // ---------------------------------------------------------------------------
  // GET /places/:id
  // ---------------------------------------------------------------------------

  getById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params["id"]);
      const place = await this.getByIdUseCase.execute(id);
      res.status(200).json(formatPlace(place));
    } catch (error) {
      next(error);
    }
  };

  // ---------------------------------------------------------------------------
  // PATCH /places/:id
  // ---------------------------------------------------------------------------

  update = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params["id"]);
      const parsed = UpdatePlaceSchema.parse(req.body);

      const input: UpdatePlaceInput = {
        name: parsed.name,
        description: parsed.shortDescription ?? parsed.description,
        category: parsed.category,
        environment: parsed.environment,
        ...(parsed.lat !== undefined && parsed.lon !== undefined
          ? {
              location: {
                type: "Point",
                coordinates: [parsed.lon, parsed.lat],
              },
            }
          : {}),
      };

      const place = await this.updateUseCase.execute(id, input);
      res.status(200).json(formatPlace(place));
    } catch (error) {
      next(error);
    }
  };

  // ---------------------------------------------------------------------------
  // DELETE /places/:id
  // ---------------------------------------------------------------------------

  delete = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params["id"]);
      await this.deleteUseCase.execute(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
