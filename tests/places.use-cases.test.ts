import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ObjectId } from "mongodb";
import { CreatePlaceUseCase } from "../src/modules/places/application/CreatePlaceUseCase.js";
import { GetPlaceByIdUseCase } from "../src/modules/places/application/GetPlaceByIdUseCase.js";
import { ListPlacesUseCase } from "../src/modules/places/application/ListPlacesUseCase.js";
import { UpdatePlaceUseCase } from "../src/modules/places/application/UpdatePlaceUseCase.js";
import { DeletePlaceUseCase } from "../src/modules/places/application/DeletePlaceUseCase.js";
import type {
  PlaceRepository,
  UpdatePlaceCondition,
} from "../src/modules/places/application/ports/PlaceRepository.js";
import type {
  CreatePlaceInput,
  PlaceCategory,
  PlaceDocument,
  PlaceFilters,
  UpdatePlaceInput,
} from "../src/modules/places/domain/Place.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/shared/errors/AppError.js";

// ---------------------------------------------------------------------------
// In-Memory Place Repository for tests
// ---------------------------------------------------------------------------

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

class InMemoryPlaceRepository implements PlaceRepository {
  public places: PlaceDocument[] = [];

  async create(input: CreatePlaceInput): Promise<PlaceDocument> {
    const now = new Date();
    const doc: PlaceDocument = {
      _id: new ObjectId(),
      name: input.name,
      description: input.description,
      category: input.category,
      environment: input.environment,
      location: input.location,
      tags: input.tags,
      createdAt: now,
      updatedAt: now,
    };
    this.places.push(doc);
    return doc;
  }

  async findById(id: string): Promise<PlaceDocument | null> {
    return this.places.find((p) => p._id.toString() === id) ?? null;
  }

  async findAll(
    filters?: PlaceFilters,
  ): Promise<{ data: PlaceDocument[]; total: number }> {
    let result = [...this.places];
    if (filters?.category) {
      result = result.filter((p) => p.category === filters.category);
    }
    if (filters?.environment) {
      result = result.filter((p) => p.environment === filters.environment);
    }
    const total = result.length;
    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;
    const data = result.slice(skip, skip + limit);
    return { data, total };
  }

  async findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
    category: PlaceCategory,
  ): Promise<PlaceDocument[]> {
    return this.places.filter((p) => {
      if (p.category !== category) return false;
      const [cLon, cLat] = p.location.coordinates;
      const d = haversineMeters(lat, lon, cLat, cLon);
      return d <= radiusMeters;
    });
  }

  async update(
    id: string,
    input: UpdatePlaceInput,
    condition?: UpdatePlaceCondition,
  ): Promise<PlaceDocument | null> {
    const index = this.places.findIndex((p) => p._id.toString() === id);
    if (index === -1) return null;

    const existing = this.places[index];
    if (condition?.notEditedSince && existing.lastEditedAt) {
      if (existing.lastEditedAt >= condition.notEditedSince) {
        return null;
      }
    }

    const updated: PlaceDocument = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.environment !== undefined
        ? { environment: input.environment }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.lastEditedAt !== undefined
        ? { lastEditedAt: input.lastEditedAt }
        : {}),
      updatedAt: new Date(),
    };
    this.places[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const before = this.places.length;
    this.places = this.places.filter((p) => p._id.toString() !== id);
    return this.places.length < before;
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Places Use Cases", () => {
  it("RN-01: Cadastra um local válido com categoria e ambiente compatíveis", async () => {
    const repo = new InMemoryPlaceRepository();
    const useCase = new CreatePlaceUseCase(repo);

    const place = await useCase.execute({
      name: "Parque do Ibirapuera",
      description: "Parque urbano arborizado com pistas de corrida.",
      category: "park",
      environment: "urban",
      location: {
        type: "Point",
        coordinates: [-46.6576, -23.5874],
      },
    });

    assert.ok(place._id);
    assert.equal(place.name, "Parque do Ibirapuera");
    assert.equal(place.category, "park");
    assert.equal(place.environment, "urban");
    assert.deepEqual(place.location.coordinates, [-46.6576, -23.5874]);
  });

  it("RN-01: Rejeita cadastro quando categoria e ambiente são incompatíveis", async () => {
    const repo = new InMemoryPlaceRepository();
    const useCase = new CreatePlaceUseCase(repo);

    await assert.rejects(
      async () => {
        await useCase.execute({
          name: "Trilha Urbana Errada",
          description: "Trilha em ambiente urbano que não é permitido.",
          category: "trail", // trail must be nature
          environment: "urban",
          location: {
            type: "Point",
            coordinates: [-46.6576, -23.5874],
          },
        });
      },
      (err: unknown) => {
        assert.ok(err instanceof ValidationError);
        assert.match(err.message, /not compatible/);
        return true;
      },
    );
  });

  it("RN-03: Rejeita cadastro de duplicata por proximidade <= 100m e nome semelhante", async () => {
    const repo = new InMemoryPlaceRepository();
    const useCase = new CreatePlaceUseCase(repo);

    // Cadastra o local original
    await useCase.execute({
      name: "Parque Municipal da Cidade",
      description: "Parque municipal com lago e área verde.",
      category: "park",
      environment: "urban",
      location: {
        type: "Point",
        coordinates: [-46.6576, -23.5874],
      },
    });

    // Tenta cadastrar o mesmo parque a ~40 metros com nome semelhante
    await assert.rejects(
      async () => {
        await useCase.execute({
          name: "Parque da Cidade", // semelhante!
          description: "Outra descrição do mesmo parque.",
          category: "park",
          environment: "urban",
          location: {
            type: "Point",
            // ~40m de diferença em latitude
            coordinates: [-46.6576, -23.58775],
          },
        });
      },
      (err: unknown) => {
        assert.ok(err instanceof ConflictError);
        assert.match(err.message, /already exists nearby/);
        return true;
      },
    );
  });

  it("RN-03: Permite cadastro de local próximo se a categoria for diferente", async () => {
    const repo = new InMemoryPlaceRepository();
    const useCase = new CreatePlaceUseCase(repo);

    await useCase.execute({
      name: "Mirante da Praia",
      description: "Mirante com vista para o mar.",
      category: "viewpoint",
      environment: "nature",
      location: {
        type: "Point",
        coordinates: [-45.0, -23.0],
      },
    });

    const secondPlace = await useCase.execute({
      name: "Mirante da Praia",
      description: "Praia logo abaixo do mirante.",
      category: "beach", // categoria diferente!
      environment: "nature",
      location: {
        type: "Point",
        coordinates: [-45.0001, -23.0001],
      },
    });

    assert.ok(secondPlace._id);
  });

  it("RN-02: Lista locais públicos com paginação e filtro por categoria", async () => {
    const repo = new InMemoryPlaceRepository();
    const createUseCase = new CreatePlaceUseCase(repo);
    const listUseCase = new ListPlacesUseCase(repo);

    await createUseCase.execute({
      name: "Cachoeira do Salto",
      description: "Linda cachoeira de águas cristalinas.",
      category: "waterfall",
      environment: "nature",
      location: { type: "Point", coordinates: [-45.1, -23.1] },
    });

    await createUseCase.execute({
      name: "Parque das Flores",
      description: "Parque com belo paisagismo e flores.",
      category: "park",
      environment: "urban",
      location: { type: "Point", coordinates: [-46.1, -23.5] },
    });

    const all = await listUseCase.execute({ page: 1, limit: 10 });
    assert.equal(all.total, 2);
    assert.equal(all.data.length, 2);

    const parksOnly = await listUseCase.execute({ category: "park" });
    assert.equal(parksOnly.total, 1);
    assert.equal(parksOnly.data[0].name, "Parque das Flores");
  });

  it("RN-02: Consulta local por ID existente e lança NotFoundError para inexistente", async () => {
    const repo = new InMemoryPlaceRepository();
    const createUseCase = new CreatePlaceUseCase(repo);
    const getByIdUseCase = new GetPlaceByIdUseCase(repo);

    const created = await createUseCase.execute({
      name: "Pico das Agulhas",
      description: "Pico de altitude elevada com vista panorâmica.",
      category: "peak",
      environment: "nature",
      location: { type: "Point", coordinates: [-44.6, -22.3] },
    });

    const found = await getByIdUseCase.execute(created._id.toString());
    assert.equal(found.name, "Pico das Agulhas");

    await assert.rejects(
      async () => {
        await getByIdUseCase.execute(new ObjectId().toString());
      },
      (err: unknown) => {
        assert.ok(err instanceof NotFoundError);
        return true;
      },
    );
  });

  it("RN-04 & RN-05: Permite editar campos e impede mais de uma edição no mesmo dia UTC", async () => {
    const repo = new InMemoryPlaceRepository();
    const createUseCase = new CreatePlaceUseCase(repo);
    const updateUseCase = new UpdatePlaceUseCase(repo);

    const created = await createUseCase.execute({
      name: "Jardim Botânico da Cidade",
      description: "Jardim botânico histórico com estufas.",
      category: "botanical_garden",
      environment: "urban",
      location: { type: "Point", coordinates: [-46.62, -23.63] },
    });

    const id = created._id.toString();

    // 1ª edição no dia -> Sucesso (RN-04)
    const updated = await updateUseCase.execute(id, {
      description: "Jardim botânico histórico com estufas restauradas.",
    });

    assert.equal(
      updated.description,
      "Jardim botânico histórico com estufas restauradas.",
    );
    assert.ok(updated.lastEditedAt);

    // 2ª edição no mesmo dia UTC -> Rejeitada (RN-05)
    await assert.rejects(
      async () => {
        await updateUseCase.execute(id, {
          name: "Jardim Botânico Central",
        });
      },
      (err: unknown) => {
        assert.ok(err instanceof BadRequestError);
        assert.match(err.message, /already been edited today/);
        return true;
      },
    );
  });

  it("RN-05: Protege atomicamente contra edições simultâneas concorrentes", async () => {
    const repo = new InMemoryPlaceRepository();
    const createUseCase = new CreatePlaceUseCase(repo);
    const updateUseCase = new UpdatePlaceUseCase(repo);

    const created = await createUseCase.execute({
      name: "Parque Linear",
      description: "Parque ao longo do córrego com pista de caminhada.",
      category: "park",
      environment: "urban",
      location: { type: "Point", coordinates: [-46.7, -23.5] },
    });
    const id = created._id.toString();

    // Dispara duas edições simultâneas concorrentes com Promise.allSettled
    const results = await Promise.allSettled([
      updateUseCase.execute(id, { description: "Primeira edição concorrente" }),
      updateUseCase.execute(id, { description: "Segunda edição concorrente" }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    // Exatamente uma deve ser aceita e a outra deve ser rejeitada pelo lock atômico
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    const error = (rejected[0] as PromiseRejectedResult).reason as Error;
    assert.ok(error instanceof BadRequestError);
    assert.match(error.message, /already been edited today/);
  });

  it("RN-06: Exclui um local existente (hard delete) e falha em segunda exclusão", async () => {
    const repo = new InMemoryPlaceRepository();
    const createUseCase = new CreatePlaceUseCase(repo);
    const deleteUseCase = new DeletePlaceUseCase(repo);
    const getByIdUseCase = new GetPlaceByIdUseCase(repo);

    const created = await createUseCase.execute({
      name: "Camping Recanto",
      description: "Área de camping estruturada à beira do rio.",
      category: "camp_site",
      environment: "nature",
      location: { type: "Point", coordinates: [-45.5, -23.2] },
    });

    const id = created._id.toString();

    // Hard delete
    await deleteUseCase.execute(id);

    // Deve retornar 404 ao buscar o excluído
    await assert.rejects(
      async () => {
        await getByIdUseCase.execute(id);
      },
      (err: unknown) => {
        assert.ok(err instanceof NotFoundError);
        return true;
      },
    );

    // Deletar novamente deve falhar com NotFoundError
    await assert.rejects(
      async () => {
        await deleteUseCase.execute(id);
      },
      (err: unknown) => {
        assert.ok(err instanceof NotFoundError);
        return true;
      },
    );
  });
});
