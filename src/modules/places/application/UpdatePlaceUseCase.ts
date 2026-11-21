import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "../../../shared/errors/AppError.js";
import { categoryEnvironmentMap } from "../domain/Place.js";
import type { PlaceDocument, UpdatePlaceInput } from "../domain/Place.js";
import type { PlaceRepository } from "./ports/PlaceRepository.js";

export class UpdatePlaceUseCase {
  constructor(private readonly placeRepository: PlaceRepository) {}

  async execute(id: string, input: UpdatePlaceInput): Promise<PlaceDocument> {
    const existing = await this.placeRepository.findById(id);

    if (!existing) {
      throw new NotFoundError(`Place with id "${id}" not found`);
    }

    // RN-05: Calculate start of current UTC day (00:00:00.000Z)
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    // Fast-path: if already edited today in UTC, fail immediately
    if (existing.lastEditedAt && existing.lastEditedAt >= startOfTodayUtc) {
      throw new BadRequestError(
        "This place has already been edited today. Please try again tomorrow.",
      );
    }

    // Determine the effective category and environment after the update
    const effectiveCategory = input.category ?? existing.category;
    const effectiveEnvironment = input.environment ?? existing.environment;

    // Validate category/environment compatibility
    const allowedEnvironments = categoryEnvironmentMap[effectiveCategory];
    if (!allowedEnvironments.includes(effectiveEnvironment)) {
      throw new ValidationError(
        `Environment "${effectiveEnvironment}" is not compatible with category "${effectiveCategory}". ` +
          `Allowed environments: ${allowedEnvironments.join(", ")}`,
      );
    }

    const updatedInput: UpdatePlaceInput = {
      ...input,
      lastEditedAt: now,
    };

    // RN-05: Atomic conditional update protecting against concurrent requests
    const updated = await this.placeRepository.update(id, updatedInput, {
      notEditedSince: startOfTodayUtc,
    });

    if (!updated) {
      // Check if place was deleted concurrently or if concurrent request won the race
      const current = await this.placeRepository.findById(id);
      if (!current) {
        throw new NotFoundError(`Place with id "${id}" not found`);
      }
      throw new BadRequestError(
        "This place has already been edited today. Please try again tomorrow.",
      );
    }

    return updated;
  }
}
