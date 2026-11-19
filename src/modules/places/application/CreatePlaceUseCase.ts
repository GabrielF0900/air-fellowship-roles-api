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
    // Validate category/environment compatibility
    const allowedEnvironments = categoryEnvironmentMap[input.category];
    if (!allowedEnvironments.includes(input.environment)) {
      throw new ValidationError(
        `Environment "${input.environment}" is not compatible with category "${input.category}". ` +
          `Allowed environments: ${allowedEnvironments.join(", ")}`,
      );
    }

    // RN-03: Check for nearby duplicates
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
          `A similar place "${candidate.name}" already exists nearby in the same category.`,
        );
      }
    }

    return this.placeRepository.create(input);
  }

  /**
   * Normalises a name: lowercase, strip accents, strip punctuation.
   */
  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // remove diacritics
      .replace(/[^\w\s]/g, "") // strip punctuation
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Returns true when the two names are considered "similar" (RN-03):
   * 1. Direct equality or substring containment.
   * 2. Levenshtein edit distance <= 35 % of the maximum length.
   * 3. Word token overlap:
   *    - stopwords (de, da, do, das, dos, e, em, etc.) filtered out;
   *    - one significant word set is a subset of the other (>= 2 words);
   *    - or Jaccard similarity index of words >= 0.5.
   */
  private isSimilarName(a: string, b: string): boolean {
    const na = this.normalizeName(a);
    const nb = this.normalizeName(b);

    if (na === nb) return true;
    if (na.includes(nb) || nb.includes(na)) return true;

    // Levenshtein distance check (allowing up to 35% typo/edit tolerance)
    const maxLen = Math.max(na.length, nb.length);
    const dist = this.levenshtein(na, nb);
    if (dist <= Math.ceil(maxLen * 0.35)) return true;

    // Word token overlap check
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

      // Check if one set of tokens is a subset of the other (>= 2 significant words)
      if (
        (intersectionCount === tokensA.size && tokensA.size >= 2) ||
        (intersectionCount === tokensB.size && tokensB.size >= 2)
      ) {
        return true;
      }

      // Jaccard similarity coefficient
      const unionCount = tokensA.size + tokensB.size - intersectionCount;
      if (unionCount > 0 && intersectionCount / unionCount >= 0.5) {
        return true;
      }
    }

    return false;
  }

  /**
   * Classic iterative Levenshtein distance.
   */
  private levenshtein(s: string, t: string): number {
    const m = s.length;
    const n = t.length;

    // Use a single-row DP array
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    let curr = new Array<number>(n + 1);

    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        curr[j] = Math.min(
          prev[j] + 1, // deletion
          curr[j - 1] + 1, // insertion
          prev[j - 1] + cost, // substitution
        );
      }
      [prev, curr] = [curr, prev];
    }

    return prev[n];
  }
}
