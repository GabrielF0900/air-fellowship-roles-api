import "dotenv/config";
import { connectToDatabase, closeDatabase } from "./mongoClient.js";
import { MongoPlaceRepository } from "../../modules/places/infrastructure/MongoPlaceRepository.js";
import type { CreatePlaceInput } from "../../modules/places/domain/Place.js";

const DEMO_PLACES: CreatePlaceInput[] = [
  {
    name: "Parque do Ibirapuera",
    description:
      "Grande parque urbano arborizado em São Paulo, com pistas de corrida, museus, lagos e áreas verdes para lazer.",
    category: "park",
    environment: "urban",
    location: {
      type: "Point",
      coordinates: [-46.6576, -23.5874],
    },
    tags: ["parque", "arborizado", "lazer", "esporte"],
  },
  {
    name: "Jardim Botânico de São Paulo",
    description:
      "Refúgio verde com orquidário, estufas históricas, lagos de ninfeias e nascentes do riacho do Ipiranga.",
    category: "botanical_garden",
    environment: "urban",
    location: {
      type: "Point",
      coordinates: [-46.6231, -23.6385],
    },
    tags: ["jardim botânico", "flores", "natureza urbana"],
  },
  {
    name: "Trilha da Pedra Bonita",
    description:
      "Trilha de nível moderado localizada no Parque Nacional da Tijuca com vista espetacular para a Pedra da Gávea e São Conrado.",
    category: "trail",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-43.2778, -22.9867],
    },
    tags: ["trilha", "vista panorâmica", "floresta"],
  },
  {
    name: "Cachoeira do Salto",
    description:
      "Bela cachoeira com queda d'água cristalina e piscina natural própria para banho em meio à Mata Atlântica.",
    category: "waterfall",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-45.3214, -23.7821],
    },
    tags: ["cachoeira", "banho", "mata atlântica"],
  },
  {
    name: "Pico das Agulhas Negras",
    description:
      "O ponto mais alto do estado do Rio de Janeiro, localizado no Parque Nacional do Itatiaia, com formações rochosas alpinas.",
    category: "peak",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-44.6644, -22.3789],
    },
    tags: ["pico", "montanhismo", "altitude"],
  },
  {
    name: "Camping Recanto dos Pássaros",
    description:
      "Área de acampamento rústica e tranquila, com infraestrutura de banheiros e ponto de apoio próximo a riachos.",
    category: "camp_site",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-45.4512, -23.1245],
    },
    tags: ["camping", "acampamento", "rio"],
  },
  {
    name: "Mirante Dona Marta",
    description:
      "Mirante com vista privilegiada de 360 graus para o Pão de Açúcar, Baía de Guanabara e Cristo Redentor.",
    category: "viewpoint",
    environment: "urban",
    location: {
      type: "Point",
      coordinates: [-43.1961, -22.9458],
    },
    tags: ["mirante", "vista", "turismo"],
  },
  {
    name: "Praia Vermelha da Urca",
    description:
      "Praia de areias avermelhadas e mar calmo, situada entre os morros da Urca e da Babilônia.",
    category: "beach",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-43.1642, -22.9554],
    },
    tags: ["praia", "mar calmo", "pão de açúcar"],
  },
  {
    name: "Lagoa Rodrigo de Freitas",
    description:
      "Lagoa cercada por ciclovia, quiosques e áreas de esportes náuticos no coração da Zona Sul carioca.",
    category: "lake",
    environment: "urban",
    location: {
      type: "Point",
      coordinates: [-43.2117, -22.9711],
    },
    tags: ["lago", "lagoa", "remo", "ciclovia"],
  },
  {
    name: "Reserva Biológica de Paranapiacaba",
    description:
      "Área protegida de floresta ombrófila densa na Serra do Mar, com alta biodiversidade e neblina característica.",
    category: "nature_reserve",
    environment: "nature",
    location: {
      type: "Point",
      coordinates: [-46.3021, -23.7789],
    },
    tags: ["reserva", "biodiversidade", "mata atlântica"],
  },
];

async function seed(): Promise<void> {
  console.info("🌱 Conectando ao banco de dados para seed...");
  const db = await connectToDatabase();
  const repo = new MongoPlaceRepository(db);
  await repo.ensureIndexes();

  const isForceClean =
    process.argv.includes("--clean") ||
    process.env["SEED_FORCE_CLEAN"] === "true";

  if (isForceClean) {
    console.info(
      "⚠️ Modo --clean ativo: removendo locais existentes antes do seed...",
    );
    await db.collection("places").deleteMany({});
  } else {
    console.info(
      "ℹ️ Modo seguro (não-destrutivo): locais existentes serão preservados. Passe '--clean' se desejar resetar.",
    );
  }

  console.info("🚀 Verificando e inserindo locais de demonstração...");
  let inserted = 0;
  let skipped = 0;

  for (const place of DEMO_PLACES) {
    const existing = await db
      .collection("places")
      .findOne({ name: place.name, category: place.category });

    if (existing) {
      console.info(
        `  ⏭️ Já existente: [${place.category}] ${place.name} (id: ${existing._id.toString()})`,
      );
      skipped++;
      continue;
    }

    const created = await repo.create(place);
    console.info(
      `  ✅ Cadastrado: [${created.category}] ${created.name} (id: ${created._id.toString()})`,
    );
    inserted++;
  }

  console.info(
    `✨ Seed finalizado: ${inserted} cadastrados, ${skipped} preservados (total catálogo: ${DEMO_PLACES.length}).`,
  );
  await closeDatabase();
}

seed().catch(async (error: unknown) => {
  console.error("❌ Erro durante o seed:", error);
  await closeDatabase();
  process.exit(1);
});
