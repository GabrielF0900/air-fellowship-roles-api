import { NotFoundError } from "../../../shared/errors/AppError.js";
import type { PlaceDocument } from "../domain/Place.js";
import type { PlaceRepository } from "./ports/PlaceRepository.js";

export class GetPlaceByIdUseCase {
  constructor(private readonly placeRepository: PlaceRepository) {}

  async execute(id: string): Promise<PlaceDocument> {
    const place = await this.placeRepository.findById(id);

    if (!place) {
      throw new NotFoundError(
        `Local com ID "${id}" não foi encontrado / Place with id "${id}" not found`,
      );
    }

    return place;
  }
}
