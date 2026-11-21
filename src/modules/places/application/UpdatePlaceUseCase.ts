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
      throw new NotFoundError(
        `Local com ID "${id}" não foi encontrado / Place with id "${id}" not found`,
      );
    }

    // RN-05: Início do dia corrente no fuso UTC (00:00:00.000Z)
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    // Validação rápida: se já foi editado hoje em UTC, rejeita imediatamente
    if (existing.lastEditedAt && existing.lastEditedAt >= startOfTodayUtc) {
      throw new BadRequestError(
        "Este local já foi editado hoje. Cada local só pode ser editado 1 vez por dia (fuso UTC) / This place has already been edited today. Please try again tomorrow.",
      );
    }

    // Determina a categoria e o ambiente efetivos após a edição
    const effectiveCategory = input.category ?? existing.category;
    const effectiveEnvironment = input.environment ?? existing.environment;

    // RN-01 / RN-04: Valida compatibilidade da combinação categoria ↔ ambiente
    const allowedEnvironments = categoryEnvironmentMap[effectiveCategory];
    if (!allowedEnvironments.includes(effectiveEnvironment)) {
      throw new ValidationError(
        `Ambiente "${effectiveEnvironment}" não é compatível com a categoria "${effectiveCategory}". Ambientes permitidos: ${allowedEnvironments.join(", ")} / Environment "${effectiveEnvironment}" is not compatible with category "${effectiveCategory}". Allowed environments: ${allowedEnvironments.join(", ")}`,
      );
    }

    const updatedInput: UpdatePlaceInput = {
      ...input,
      lastEditedAt: now,
    };

    // RN-05: Atualização atômica condicional no MongoDB contra requisições concorrentes
    const updated = await this.placeRepository.update(id, updatedInput, {
      notEditedSince: startOfTodayUtc,
    });

    if (!updated) {
      // Verifica se o local foi excluído simultaneamente ou se outra requisição concorrente venceu a corrida
      const current = await this.placeRepository.findById(id);
      if (!current) {
        throw new NotFoundError(
          `Local com ID "${id}" não foi encontrado / Place with id "${id}" not found`,
        );
      }
      throw new BadRequestError(
        "Este local já foi editado hoje. Cada local só pode ser editado 1 vez por dia (fuso UTC) / This place has already been edited today. Please try again tomorrow.",
      );
    }

    return updated;
  }
}
