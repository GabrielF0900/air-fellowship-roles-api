import type { PlaceDocument, PlaceFilters } from "../domain/Place.js";
import type { PlaceRepository } from "./ports/PlaceRepository.js";

export interface ListPlacesInput {
  category?: PlaceFilters["category"];
  environment?: PlaceFilters["environment"];
  page?: number;
  limit?: number;
}

export interface ListPlacesOutput {
  data: PlaceDocument[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ListPlacesUseCase {
  constructor(private readonly placeRepository: PlaceRepository) {}

  async execute(input: ListPlacesInput = {}): Promise<ListPlacesOutput> {
    const page = Math.max(1, input.page ?? 1);
    const limit = Math.min(100, Math.max(1, input.limit ?? 20));

    const filters: PlaceFilters = {
      category: input.category,
      environment: input.environment,
      page,
      limit,
    };

    const { data, total } = await this.placeRepository.findAll(filters);
    const totalPages = Math.ceil(total / limit);

    return { data, total, page, limit, totalPages };
  }
}
