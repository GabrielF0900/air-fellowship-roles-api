import {
  ConflictError,
  ValidationError,
} from "../../../shared/errors/AppError.js";
import { env } from "../../../config/env.js";
import { categoryEnvironmentMap } from "../domain/Place.js";
import type { CreatePlaceInput, PlaceDocument } from "../domain/Place.js";
import type { PlaceRepository } from "./ports/PlaceRepository.js";

export class CreatePlaceUseCase {
  constructor(private readonly placeRepository: PlaceRepository) {}

  async execute(input: CreatePlaceInput): Promise<PlaceDocument> {
    // RN-01: Valida compatibilidade entre categoria e ambiente
    const allowedEnvironments = categoryEnvironmentMap[input.category];
    if (!allowedEnvironments.includes(input.environment)) {
      throw new ValidationError(
        `Ambiente "${input.environment}" não é compatível com a categoria "${input.category}". Ambientes permitidos: ${allowedEnvironments.join(", ")} / Environment "${input.environment}" is not compatible with category "${input.category}". Allowed environments: ${allowedEnvironments.join(", ")}`,
      );
    }

    // RN-03: Verifica duplicidade por proximidade (<= 100m) e similaridade de nome
    const [lon, lat] = input.location.coordinates;
    const nearby = await this.placeRepository.findNearby(
      lat,
      lon,
      env.DUPLICATE_RADIUS_METERS,
      input.category,
    );

    for (const candidate of nearby) {
      if (this.isSimilarName(input.name, candidate.name)) {
        throw new ConflictError(
          `Já existe um local semelhante ("${candidate.name}") cadastrado nas proximidades nesta categoria / A similar place "${candidate.name}" already exists nearby in the same category.`,
        );
      }
    }

    return this.placeRepository.create(input);
  }

  /**
   * Normaliza o nome para comparação: minúsculas, sem acentos e sem pontuação.
   */
  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * RN-03: Avalia similaridade de nomes de forma determinística:
   * 1. Igualdade direta ou contenção de substring.
   * 2. Distância de edição Levenshtein (tolerância de até 35%).
   * 3. Sobreposição de tokens sem stopwords ou índice de Jaccard >= 0.5.
   */
  private isSimilarName(a: string, b: string): boolean {
    const na = this.normalizeName(a);
    const nb = this.normalizeName(b);

    if (na === nb) return true;
    if (na.includes(nb) || nb.includes(na)) return true;

    // Distância de Levenshtein (permite até 35% de variação de digitação)
    const maxLen = Math.max(na.length, nb.length);
    const dist = this.levenshtein(na, nb);
    if (dist <= Math.ceil(maxLen * 0.35)) return true;

    // Análise de tokens de palavras significativas (sem stopwords em português)
    const stopWords = new Set([
      "de",
      "da",
      "do",
      "das",
      "dos",
      "e",
      "em",
      "no",
      "na",
      "nos",
      "nas",
      "o",
      "a",
      "os",
      "as",
    ]);
    const tokensA = new Set(
      na.split(" ").filter((w) => w.length > 1 && !stopWords.has(w)),
    );
    const tokensB = new Set(
      nb.split(" ").filter((w) => w.length > 1 && !stopWords.has(w)),
    );

    if (tokensA.size > 0 && tokensB.size > 0) {
      let intersectionCount = 0;
      for (const token of tokensA) {
        if (tokensB.has(token)) {
          intersectionCount++;
        }
      }

      // Verifica se as palavras de um nome são subconjunto do outro (>= 2 palavras)
      if (
        (intersectionCount === tokensA.size && tokensA.size >= 2) ||
        (intersectionCount === tokensB.size && tokensB.size >= 2)
      ) {
        return true;
      }

      // Coeficiente de similaridade de Jaccard
      const unionCount = tokensA.size + tokensB.size - intersectionCount;
      if (unionCount > 0 && intersectionCount / unionCount >= 0.5) {
        return true;
      }
    }

    return false;
  }

  /**
   * Cálculo clássico iterativo da distância de Levenshtein.
   */
  private levenshtein(s: string, t: string): number {
    const m = s.length;
    const n = t.length;

    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    let curr = new Array<number>(n + 1);

    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }

    return prev[n];
  }
}
