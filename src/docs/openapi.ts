export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Rolês API",
    version: "1.0.0",
    description:
      "API REST de catálogo de locais com pegada de natureza (ambientes naturais e urbanos) para o desafio AI/R Fellowship — Fase 1.\n\nPermite cadastrar, consultar, editar, excluir locais e obter a previsão meteorológica via integração com a Open-Meteo.",
    contact: {
      name: "AI/R Fellowship",
    },
    license: {
      name: "CC BY 4.0 (Open-Meteo attribution)",
      url: "https://creativecommons.org/licenses/by/4.0/",
    },
  },
  servers: [
    {
      url: "/",
      description: "Servidor local ou atual",
    },
  ],
  tags: [
    {
      name: "Places",
      description:
        "Operações de gerenciamento do catálogo de locais (RN-01 a RN-06)",
    },
    {
      name: "Weather",
      description: "Previsão do tempo integrada ao Open-Meteo Forecast (RN-07)",
    },
    {
      name: "Health",
      description: "Verificação de disponibilidade do serviço",
    },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Verifica a integridade da aplicação",
        description:
          "Retorna o status do servidor HTTP e da conexão com o banco de dados MongoDB.",
        responses: {
          "200": {
            description: "Serviço operacional",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "ok" },
                    service: { type: "string", example: "roles-api" },
                  },
                  required: ["status", "service"],
                },
              },
            },
          },
        },
      },
    },
    "/places": {
      post: {
        tags: ["Places"],
        summary: "Cadastra um novo local (RN-01 / RN-03)",
        description:
          "Cadastra um local com nome, categoria, ambiente compatível, coordenadas geográficas e descrição curta. Verifica duplicidade por proximidade de até 100m e nome semelhante na mesma categoria (RN-03).",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreatePlaceInput",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Local cadastrado com sucesso",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Place",
                },
              },
            },
          },
          "400": {
            description: "Requisição inválida",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "409": {
            description:
              "Conflito de duplicidade (RN-03): local semelhante a menos de 100m",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "422": {
            description:
              "Erro de validação (incompatibilidade de categoria/ambiente ou dados inválidos)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ValidationErrorResponse",
                },
              },
            },
          },
        },
      },
      get: {
        tags: ["Places"],
        summary: "Lista locais públicos com filtros e paginação (RN-02)",
        description:
          "Retorna a listagem paginada de locais públicos cadastrados, com opção de filtro por categoria e ambiente.",
        parameters: [
          {
            name: "category",
            in: "query",
            required: false,
            schema: { $ref: "#/components/schemas/PlaceCategory" },
            description: "Filtrar por categoria",
          },
          {
            name: "environment",
            in: "query",
            required: false,
            schema: { $ref: "#/components/schemas/PlaceEnvironment" },
            description: "Filtrar por ambiente",
          },
          {
            name: "page",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, default: 1 },
            description: "Número da página",
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
            description: "Quantidade de registros por página",
          },
        ],
        responses: {
          "200": {
            description: "Lista de locais retornada com sucesso",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Place" },
                    },
                    total: { type: "integer", example: 42 },
                    page: { type: "integer", example: 1 },
                    limit: { type: "integer", example: 20 },
                    totalPages: { type: "integer", example: 3 },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/places/{id}": {
      get: {
        tags: ["Places"],
        summary: "Consulta a ficha de um local (RN-02)",
        description:
          "Retorna os detalhes completos de um local pelo seu identificador único.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Identificador único do local (ObjectId)",
          },
        ],
        responses: {
          "200": {
            description: "Local encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Place" },
              },
            },
          },
          "404": {
            description: "Local não encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      patch: {
        tags: ["Places"],
        summary: "Edita um local (RN-04 / RN-05)",
        description:
          "Permite atualizar campos permitidos mantendo o identificador imutável e respeitando as regras de compatibilidade. Cada local só pode ser editado no máximo 1 vez por dia UTC (RN-05).",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Identificador único do local",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdatePlaceInput" },
            },
          },
        },
        responses: {
          "200": {
            description: "Local atualizado com sucesso",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Place" },
              },
            },
          },
          "400": {
            description:
              "Limite de edição diária atingido (RN-05) ou payload inválido",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "Local não encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "422": {
            description: "Erro de validação ou incompatibilidade",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ValidationErrorResponse",
                },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Places"],
        summary: "Exclui um local definitivamente (RN-06)",
        description:
          "Realiza a exclusão física (hard delete) do local pelo seu identificador.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Identificador único do local",
          },
        ],
        responses: {
          "204": {
            description: "Local excluído com sucesso (sem conteúdo no corpo)",
          },
          "404": {
            description: "Local não encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/places/{id}/weather": {
      get: {
        tags: ["Weather"],
        summary: "Consulta a previsão do tempo para o local (RN-07)",
        description:
          "Obtém a previsão meteorológica (temperatura, precipitação, nascer e pôr do sol) baseada nas coordenadas do local via Open-Meteo, com cache de 1 hora e atribuição CC BY 4.0.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Identificador único do local",
          },
        ],
        responses: {
          "200": {
            description: "Previsão do tempo obtida com sucesso",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WeatherForecast" },
              },
            },
          },
          "404": {
            description: "Local não encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description:
              "Falha na comunicação com o serviço externo Open-Meteo (429 ou 5xx)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      PlaceCategory: {
        type: "string",
        enum: [
          "trail",
          "waterfall",
          "peak",
          "camp_site",
          "viewpoint",
          "beach",
          "nature_reserve",
          "lake",
          "park",
          "botanical_garden",
        ],
        example: "park",
      },
      PlaceEnvironment: {
        type: "string",
        enum: ["nature", "urban"],
        example: "urban",
      },
      GeoJsonPoint: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["Point"], example: "Point" },
          coordinates: {
            type: "array",
            items: { type: "number" },
            minItems: 2,
            maxItems: 2,
            description: "[longitude, latitude]",
            example: [-46.6333, -23.5505],
          },
        },
        required: ["type", "coordinates"],
      },
      CreatePlaceInput: {
        type: "object",
        description:
          "Payload para criação de um novo local. O campo de descrição pode ser enviado como `shortDescription` ou `description` (pelo menos um é obrigatório).",
        properties: {
          name: {
            type: "string",
            minLength: 3,
            maxLength: 100,
            example: "Parque do Ibirapuera",
          },
          shortDescription: {
            type: "string",
            minLength: 10,
            maxLength: 500,
            description:
              "Descrição curta do local (alternativo a `description`). Pelo menos um dos dois deve ser fornecido.",
            example:
              "Parque urbano arborizado com pistas de corrida, lagos e museus.",
          },
          description: {
            type: "string",
            minLength: 10,
            maxLength: 500,
            description:
              "Alias de `shortDescription`. Aceito para compatibilidade — pelo menos um dos dois deve ser fornecido.",
            example:
              "Parque urbano arborizado com pistas de corrida, lagos e museus.",
          },
          category: {
            $ref: "#/components/schemas/PlaceCategory",
          },
          environment: {
            $ref: "#/components/schemas/PlaceEnvironment",
          },
          lat: {
            type: "number",
            minimum: -90,
            maximum: 90,
            example: -23.5874,
          },
          lon: {
            type: "number",
            minimum: -180,
            maximum: 180,
            example: -46.6576,
          },
        },
        required: ["name", "category", "environment", "lat", "lon"],
      },
      UpdatePlaceInput: {
        type: "object",
        description:
          "Payload para edição parcial de um local. Pelo menos um campo deve ser enviado. O campo de descrição pode ser enviado como `shortDescription` ou `description`. Se for atualizar coordenadas, `lat` e `lon` devem ser fornecidos juntos obrigatoriamente.",
        properties: {
          name: { type: "string", minLength: 3, maxLength: 100 },
          shortDescription: {
            type: "string",
            minLength: 10,
            maxLength: 500,
            description:
              "Descrição curta do local (alternativo a `description`).",
          },
          description: {
            type: "string",
            minLength: 10,
            maxLength: 500,
            description:
              "Alias de `shortDescription`. Aceito para compatibilidade.",
          },
          category: { $ref: "#/components/schemas/PlaceCategory" },
          environment: { $ref: "#/components/schemas/PlaceEnvironment" },
          lat: {
            type: "number",
            minimum: -90,
            maximum: 90,
            description: "Latitude. Deve ser enviada em conjunto com `lon`.",
          },
          lon: {
            type: "number",
            minimum: -180,
            maximum: 180,
            description: "Longitude. Deve ser enviada em conjunto com `lat`.",
          },
        },
      },
      Place: {
        type: "object",
        description: "Representação completa de um local retornado pela API.",
        properties: {
          id: {
            type: "string",
            description: "Identificador único (alias de `_id`, formato string)",
            example: "64f9b8c2d1e2f3a4b5c6d7e8",
          },
          _id: {
            type: "string",
            description:
              "Identificador MongoDB (ObjectId serializado como string)",
            example: "64f9b8c2d1e2f3a4b5c6d7e8",
          },
          name: { type: "string", example: "Parque do Ibirapuera" },
          shortDescription: {
            type: "string",
            description: "Descrição curta do local (alias de `description`)",
            example:
              "Parque urbano arborizado com pistas de corrida, lagos e museus.",
          },
          description: {
            type: "string",
            description: "Alias de `shortDescription` (mesmo valor)",
            example:
              "Parque urbano arborizado com pistas de corrida, lagos e museus.",
          },
          category: { $ref: "#/components/schemas/PlaceCategory" },
          environment: { $ref: "#/components/schemas/PlaceEnvironment" },
          location: { $ref: "#/components/schemas/GeoJsonPoint" },
          lastEditedAt: {
            type: "string",
            format: "date-time",
            description:
              "Data/hora da última edição (ISO 8601). Presente apenas se o local já foi editado.",
            nullable: true,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: [
          "id",
          "_id",
          "name",
          "shortDescription",
          "description",
          "category",
          "environment",
          "location",
          "createdAt",
          "updatedAt",
        ],
      },
      WeatherForecast: {
        type: "object",
        description:
          "Previsão meteorológica agregada diária obtida via Open-Meteo Forecast API.",
        properties: {
          date: {
            type: "string",
            description: "Data da previsão (YYYY-MM-DD)",
            example: "2026-11-19",
          },
          temperature: {
            type: "object",
            description:
              "Temperaturas máxima e mínima diárias agregadas obtidas da Open-Meteo.",
            properties: {
              max: {
                type: "number",
                description: "Temperatura máxima diária esperada (°C)",
                example: 28.5,
              },
              min: {
                type: "number",
                description: "Temperatura mínima diária esperada (°C)",
                example: 18.2,
              },
              unit: { type: "string", example: "°C" },
            },
            required: ["max", "min", "unit"],
          },
          precipitation: {
            type: "object",
            properties: {
              sum: {
                type: "number",
                description:
                  "Volume total de precipitação diária acumulada (mm)",
                example: 1.5,
              },
              probability: {
                type: "number",
                description:
                  "Probabilidade máxima de precipitação durante o dia (0 a 100%)",
                example: 45,
              },
              unit: { type: "string", example: "mm" },
            },
            required: ["sum", "probability", "unit"],
          },
          sunrise: {
            type: "string",
            description:
              "Hora do nascer do sol (formato ISO 8601 sem timezone)",
            example: "2026-11-19T05:12",
          },
          sunset: {
            type: "string",
            description: "Hora do pôr do sol (formato ISO 8601 sem timezone)",
            example: "2026-11-19T18:43",
          },
          attribution: {
            type: "string",
            description: "Atribuição obrigatória CC BY 4.0 do Open-Meteo",
            example:
              "Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/",
          },
        },
        required: [
          "date",
          "temperature",
          "precipitation",
          "sunrise",
          "sunset",
          "attribution",
        ],
      },
      ErrorResponse: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "CONFLICT" },
              message: {
                type: "string",
                example: "A similar place already exists nearby.",
              },
            },
            required: ["code", "message"],
          },
        },
        required: ["error"],
      },
      ValidationErrorResponse: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "VALIDATION_ERROR" },
              message: { type: "string", example: "Request validation failed" },
              issues: { type: "array", items: { type: "object" } },
            },
            required: ["code", "message"],
          },
        },
        required: ["error"],
      },
    },
  },
};
