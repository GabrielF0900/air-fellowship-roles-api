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

    // RN-05: verify the edit limit — lastEditedAt must be from a different UTC day
    if (existing.lastEditedAt !== undefined) {
      const lastEditedDay = this.toUtcDateString(existing.lastEditedAt);
      const todayDay = this.toUtcDateString(new Date());

      if (lastEditedDay === todayDay) {
        throw new BadRequestError(
          "This place has already been edited today. Please try again tomorrow.",
        );
      }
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
      lastEditedAt: new Date(),
    };

    const updated = await this.placeRepository.update(id, updatedInput);

    if (!updated) {
      throw new NotFoundError(`Place with id "${id}" not found`);
    }

    return updated;
  }

  private toUtcDateString(date: Date): string {
    return date.toISOString().slice(0, 10); // "YYYY-MM-DD"
  }
}
