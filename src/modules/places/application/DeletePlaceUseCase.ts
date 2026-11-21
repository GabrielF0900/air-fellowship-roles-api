import { NotFoundError } from "../../../shared/errors/AppError.js";
import type { PlaceRepository } from "./ports/PlaceRepository.js";

export class DeletePlaceUseCase {
  constructor(private readonly placeRepository: PlaceRepository) {}

  async execute(id: string): Promise<void> {
    const deleted = await this.placeRepository.delete(id);

    if (!deleted) {
      throw new NotFoundError(
        `Local com ID "${id}" não foi encontrado / Place with id "${id}" not found`,
      );
    }
  }
}
