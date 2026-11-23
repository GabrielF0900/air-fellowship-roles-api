# Rolês API 🌿

API REST de catálogo e descoberta de locais com conexão com a natureza (ambientes naturais e urbanos) desenvolvida para o desafio técnico **AI/R Fellowship — Fase 1**.

O projeto conta com persistência geoespacial no MongoDB (índice `2dsphere`), algoritmo determinístico de deduplicação, restrições temporais de edição (UTC), integração meteorológica resiliente com a Open-Meteo sob licença CC BY 4.0 (com validação estrita Zod sem fallbacks artificiais, cache e fallback), documentação interativa OpenAPI 3.1 / Swagger UI, suíte de 38 testes automatizados (unitários e integração real), coleção Postman pronta para importação e orquestração via Docker Compose.

---

## Sumário

- [Visão Geral do Produto](#visão-geral-do-produto)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Arquitetura e Princípios (Clean Code & SOLID)](#arquitetura-e-princípios-clean-code--solid)
- [Regras de Negócio e Funcionalidades (RN-01 a RN-07)](#regras-de-negócio-e-funcionalidades-rn-01-a-rn-07)
  - [RN-01 — Cadastro de Locais](#rn-01--cadastro-de-locais)
  - [RN-02 — Leitura Pública com Paginação e Filtros](#rn-02--leitura-pública-com-paginação-e-filtros)
  - [RN-03 — Prevenção Determinística de Duplicidade](#rn-03--prevenção-determinística-de-duplicidade)
  - [RN-04 — Edição de Locais](#rn-04--edição-de-locais)
  - [RN-05 — Limite Diário de Edição (UTC)](#rn-05--limite-diário-de-edição-utc)
  - [RN-06 — Exclusão Física de Locais](#rn-06--exclusão-física-de-locais)
  - [RN-07 — Previsão Meteorológica e Cache](#rn-07--previsão-meteorológica-e-cache)
- [Documentação OpenAPI 3.1 e Swagger UI](#documentação-openapi-31-e-swagger-ui)
- [Mapeamento de Arquitetura e Dicionário de Termos do Backend](#mapeamento-de-arquitetura-e-dicionário-de-termos-do-backend)
  - [Guia de Consulta da Documentação](#guia-de-consulta-da-documentação)
  - [Mapeamento de Arquivos do Backend](#mapeamento-de-arquivos-do-backend)
  - [Dicionário de Variáveis, Entidades e Campos](#dicionário-de-variáveis-entidades-e-campos)
  - [Dicionário de Categorias e Ambientes (RN-01)](#dicionário-de-categorias-e-ambientes-rn-01)
- [Coleção de Testes no Postman](#coleção-de-testes-no-postman)
- [Evidências Visuais dos Testes no Insomnia](#evidências-visuais-dos-testes-no-insomnia)
- [Interface Visual do Banco (Mongo Express)](#interface-visual-do-banco-mongo-express)
- [Suíte de Testes Automatizados (38/38 Passando)](#suíte-de-testes-automatizados-3838-passando)
- [Como Executar o Projeto](#como-executar-o-projeto)
  - [Opção 1: Via Docker Compose (Recomendado)](#opção-1-via-docker-compose-recomendado)
  - [Opção 2: Execução Local Direta (Sem Docker)](#opção-2-execução-local-direta-sem-docker)
- [Carga Inicial de Dados (Seed)](#carga-inicial-de-dados-seed)
- [Scripts npm](#scripts-npm)
- [Guia Rápido com cURL (Ciclo Completo)](#guia-rápido-com-curl-ciclo-completo)
- [Qualidade e CI/CD](#qualidade-e-cicd)
- [Proposta de Arquitetura em Nuvem (AWS)](#proposta-de-arquitetura-em-nuvem-aws)

---

## Visão Geral do Produto

O **Rolês** é um catálogo para quem busca sair da rotina e se conectar com o ar livre, reunindo desde cachoeiras, picos e trilhas remotas até parques arborizados, praças e jardins botânicos em centros urbanos. A API foi projetada como base sólida para uma futura rede social temática de experiências ao ar livre.

Todo o conteúdo é público nesta versão, validações de entrada são rigorosas e tipadas, regras temporais seguem padrões universais (UTC) e integrações externas respeitam estritamente termos de atribuição e limites de taxa.

---

## Tecnologias Utilizadas

- **Runtime:** [Node.js 22 LTS](https://nodejs.org/) (fixado em `.nvmrc` como `22.22.0`).
- **Linguagem:** [TypeScript 5.9](https://www.typescriptlang.org/) com tipagem estrita e módulos ECMAScript nativos (`NodeNext`).
- **Framework Web:** [Express 5](https://expressjs.com/) para roteamento HTTP REST de alta performance.
- **Banco de Dados:** [MongoDB](https://www.mongodb.com/) oficial (`mongodb` driver v7.9) com indexação geoespacial `2dsphere` e índice TTL de expiração automática.
- **Validação de Dados:** [Zod 3](https://zod.dev/) para validação estrita de esquemas em tempo de execução, parsing lazy de variáveis de ambiente e validação rigorosa de respostas externas da Open-Meteo.
- **Documentação de API:** [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0) e [Swagger UI Express](https://github.com/scottie1984/swagger-ui-express).
- **Provedor Meteorológico:** [Open-Meteo Forecast API](https://open-meteo.com/) (sob licença livre CC BY 4.0).
- **Testes Automatizados:** Test Runner nativo do Node.js (`node:test`) integrado ao [tsx](https://github.com/privatenumber/tsx).
- **Padronização e Qualidade:** [ESLint 9](https://eslint.org/), [typescript-eslint](https://typescript-eslint.io/) e [Prettier](https://prettier.io/).
- **Containerização:** [Docker](https://www.docker.com/) multi-stage build e [Docker Compose](https://docs.docker.com/compose/) com MongoDB e Mongo Express.

---

## Arquitetura e Princípios (Clean Code & SOLID)

A aplicação adota a arquitetura de **Monólito Modular em Camadas**, desacoplando totalmente o domínio das regras de transporte (HTTP) e de persistência (MongoDB):

```text
src/
├── config/                  # Parsing e validação com Zod das variáveis de ambiente (Proxy lazy)
│   └── env.ts
├── shared/                  # Módulos transversais compartilhados
│   ├── database/            # Singleton MongoClient e script de Seed demo
│   ├── errors/              # Hierarquia tipada AppError (400, 404, 409, 422, 502)
│   └── middlewares/         # Middleware global de captura e formatação de erros
├── modules/
│   ├── places/              # Módulo do Catálogo de Locais (RN-01 a RN-06)
│   │   ├── domain/          # Entidades, tipos GeoJSON, enums e matriz de compatibilidade
│   │   ├── application/     # Casos de uso (Create, GetById, List, Update, Delete) e Portas (DIP)
│   │   │   └── ports/       # Interface PlaceRepository
│   │   ├── infrastructure/  # Repositório MongoDB com consultas geoespaciais ($geoWithin)
│   │   └── presentation/    # Schemas Zod, PlaceController e placesRouter
│   └── weather/             # Módulo Meteorológico (RN-07)
│       ├── domain/          # Modelagem de dados da previsão do tempo
│       ├── application/     # Caso de uso GetWeatherForecastUseCase e Portas (DIP)
│       │   └── ports/       # Interfaces WeatherService e WeatherCacheRepository
│       ├── infrastructure/  # Cliente Open-Meteo e repositório de cache com índice TTL
│       └── presentation/    # WeatherController
├── docs/                    # Especificação OpenAPI 3.1 completa
│   └── openapi.ts
├── app.ts                   # Configuração dos middlewares Express, Swagger UI e rotas
└── server.ts                # Inicialização do servidor HTTP e tratamento de graceful shutdown
```

### Princípios SOLID Aplicados

- **SRP (Single Responsibility Principle):** Cada caso de uso é isolado em seu próprio arquivo (`CreatePlaceUseCase`, `UpdatePlaceUseCase`, etc.), possuindo apenas uma razão para mudar.
- **OCP (Open/Closed Principle):** Novas categorias de locais ou novos adaptadores de previsão do tempo podem ser adicionados sem alterar os casos de uso existentes.
- **LSP (Liskov Substitution Principle):** Repositórios em memória (`InMemoryPlaceRepository`, `InMemoryWeatherCache`) implementam 100% das interfaces do domínio e são intercambiáveis nos testes automatizados sem mocks frágeis.
- **ISP (Interface Segregation Principle):** Interfaces segregadas e enxutas (`PlaceRepository`, `WeatherService`, `WeatherCacheRepository`), expondo somente os métodos necessários para a camada de aplicação.
- **DIP (Dependency Inversion Principle):** Casos de uso dependem unicamente de abstrações (interfaces/portas) injetadas no construtor, nunca de implementações concretas de banco ou de clientes HTTP.

---

## Regras de Negócio e Funcionalidades (RN-01 a RN-07)

Todas as 7 regras de negócio da especificação oficial da AI/R estão **100% implementadas, testadas e validadas**:

| Regra     | Nome                     | Descrição                                                                                                                   |   Status    |
| :-------- | :----------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :---------: |
| **RN-01** | Cadastro de Locais       | Nome, categoria, ambiente compatível, descrição curta e GeoJSON Point `[lon, lat]` com índice `2dsphere`.                   | ✅ **100%** |
| **RN-02** | Leitura Pública          | Listagem paginada (`page`, `limit`), filtros por categoria e ambiente, e busca individual por ID.                           | ✅ **100%** |
| **RN-03** | Prevenção de Duplicidade | Rejeição determinística por proximidade $\le 100\text{ m}$ e nome semelhante na mesma categoria (HTTP 409).                 | ✅ **100%** |
| **RN-04** | Edição de Locais         | Atualização de campos permitidos mantendo regras de validação da RN-01 e identificador imutável.                            | ✅ **100%** |
| **RN-05** | Limite Diário de Edição  | No máximo 1 edição por local por dia em **UTC**. Segunda tentativa no mesmo dia retorna HTTP 400.                           | ✅ **100%** |
| **RN-06** | Exclusão de Locais       | Remoção física definitiva (_hard delete_) do documento no banco, retornando HTTP 204 No Content.                            | ✅ **100%** |
| **RN-07** | Previsão do Tempo        | Integração com Open-Meteo, cache de 1 hora por coordenadas arredondadas (2 casas), créditos CC BY 4.0 e HTTP 502 em falhas. | ✅ **100%** |

---

### RN-01 — Cadastro de Locais

- **Campos:** `name` (3 a 100 caracteres), `category`, `environment`, `lat` (-90 a 90), `lon` (-180 a 180) e `shortDescription` (10 a 500 caracteres, aceitando também `description`).
- **Matriz de Compatibilidade Categoria ↔ Ambiente:**
  - `nature` apenas: `trail` (Trilha), `waterfall` (Cachoeira), `peak` (Pico), `camp_site` (Camping).
  - `nature` ou `urban`: `viewpoint` (Mirante), `beach` (Praia), `nature_reserve` (Reserva Biológica), `lake` (Lago/Lagoa).
  - `urban` apenas: `park` (Parque), `botanical_garden` (Jardim Botânico).
    _Combinações incompatíveis são rejeitadas com **HTTP 422 Unprocessable Entity**._
- **Geolocalização:** Coordenadas armazenadas no formato oficial GeoJSON `Point` com ordem obrigatória `[longitude, latitude]` e indexadas com `2dsphere`.

---

### RN-02 — Leitura Pública com Paginação e Filtros

- `GET /places`: Listagem pública com paginação (`page`, `limit`) e filtros opcionais por `category` e `environment`.
- `GET /places/:id`: Consulta direta da ficha completa por ID. Retorna **HTTP 404 Not Found** se o local não existir.

---

### RN-03 — Prevenção Determinística de Duplicidade

Se for submetido um local da **mesma categoria**, em um raio de até **100 metros** (`DUPLICATE_RADIUS_METERS`) e com **nome semelhante**, a requisição é rejeitada com **HTTP 409 Conflict**.

#### Algoritmo Determinístico de Similaridade de Nomes:

1. **Normalização:** Conversão para minúsculas, remoção de acentos/diacríticos (`normalize("NFD")`), pontuações e colapso de espaços extras.
2. **Contenção Direta:** Duplicata caso um nome contenha o outro integralmente.
3. **Distância de Levenshtein:** Duplicata se a distância de edição for $\le 35\%$ do tamanho da maior string.
4. **Análise de Tokens e Stopwords:**
   - Remoção de stopwords em português (`de`, `da`, `do`, `das`, `dos`, `e`, `em`, `no`, `na`, `nos`, `nas`, `o`, `a`, `os`, `as`).
   - Se as palavras restantes de um nome forem subconjunto das palavras do outro (com $\ge 2$ palavras), é duplicata.
   - Similaridade de **Jaccard** $\ge 0.5$ entre os conjuntos de palavras também identifica duplicata.

---

### RN-04 — Edição de Locais

- `PATCH /places/:id`: Atualização parcial de campos (`name`, `shortDescription`, `category`, `environment`, `lat`, `lon`).
- As mesmas validações de integridade e compatibilidade da RN-01 são aplicadas.
- **Validação de Coordenadas:** Se o cliente atualizar a localização, os campos `lat` e `lon` devem obrigatoriamente ser enviados juntos (envio de apenas um deles é rejeitado com **HTTP 422 Unprocessable Entity**).
- O campo `id` / `_id` é estritamente **imutável**.

---

### RN-05 — Limite Diário de Edição Atômico (UTC)

- Cada local só pode sofrer **1 edição por dia**.
- **Regra de Fuso Horário:** Utiliza-se **UTC** (`toISOString().slice(0, 10)`). Se o campo `lastEditedAt` já corresponder à data UTC de hoje, qualquer nova edição é bloqueada com **HTTP 400 Bad Request** (`This place has already been edited today. Please try again tomorrow.`).
- **Operação Condicional Atômica (Concorrência Segura):** A atualização é executada diretamente no MongoDB através de uma operação atômica condicional (`findOneAndUpdate` com filtro `$or: [{ lastEditedAt: { $exists: false } }, { lastEditedAt: { $lt: startOfTodayUtc } }]`), garantindo que requisições concorrentes disparadas no mesmo milissegundo nunca violem a restrição da RN-05.

---

### RN-06 — Exclusão Física de Locais

- `DELETE /places/:id`: Remove fisicamente o documento do banco de dados (_hard delete_).
- Retorna **HTTP 204 No Content**. Tentativas posteriores de consulta ou nova exclusão retornam **HTTP 404 Not Found**.

---

### RN-07 — Previsão Meteorológica e Cache Resiliente

- `GET /places/:id/weather`: Retorna métricas meteorológicas agregadas reais da Open-Meteo para o dia corrente:
  - Temperatura máxima e mínima diárias (`temperature_2m_max`, `temperature_2m_min` em °C);
  - Volume de precipitação acumulada (`precipitation_sum` em mm);
  - Probabilidade máxima de precipitação (`precipitation_probability_max` em %);
  - Horários precisos de nascer e pôr do sol (`sunrise`, `sunset`);
  - Atribuição sob licença CC BY 4.0.
- **Validação Estrita com Zod (`OpenMeteoDailyResponseSchema`):**
  - **Sem fallbacks artificiais:** Não utiliza valores substitutos (como temperatura zero, precipitação zero ou strings vazias) para mascarar dados incompletos ou ausentes da API externa.
  - Se a resposta externa não contiver todos os campos obrigatórios com valores finitos e datas válidas, lança explicitamente `ExternalServiceError`, evitando corromper as informações de domínio.
- **Cache Otimizado:** Armazena previsões no MongoDB (`weather_cache`) chaveadas por coordenadas arredondadas a **2 casas decimais** (`{lat.toFixed(2)}_{lon.toFixed(2)}`), com expiração automática via índice TTL de **1 hora** (`WEATHER_CACHE_TTL_SECONDS=3600`).
- **Tolerância a Falhas no Cache:** Falhas temporárias na leitura ou escrita do cache não bloqueiam o fluxo do usuário; a API faz fallback transparente para a Open-Meteo.
- **Resiliência a Falhas Externas:** Em caso de limite de taxa do Open-Meteo (429) ou falha temporária do provedor (5xx), responde com **HTTP 502 Bad Gateway** limpo e estruturado.

---

## Documentação OpenAPI 3.1 e Swagger UI

A documentação interativa completa dos contratos REST está disponível localmente:

- **Swagger UI Interativo:** [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
- **Especificação OpenAPI JSON:** [http://localhost:3000/api/docs/json](http://localhost:3000/api/docs/json)

---

## Mapeamento de Arquitetura e Dicionário de Termos do Backend

### Guia de Consulta da Documentação

Para navegar com clareza pelo projeto, utilize as fontes de informação conforme a sua necessidade:

1. **Documentação Funcional da API (Swagger UI):** Acesse [http://localhost:3000/api/docs](http://localhost:3000/api/docs) para visualizar os contratos REST interativos, schemas OpenAPI 3.1, códigos de resposta HTTP (200, 201, 204, 400, 404, 409, 422, 502) e executar testes diretamente pelo navegador.
2. **Mapeamento Técnico e Arquitetural (Tabelas abaixo):** Conforme a **Regra 5 do edital oficial** (_"Manter identificadores, caminhos, contratos, variáveis de ambiente, código e testes em inglês; documentação funcional pode ser em português"_), o código-fonte permanece em inglês, e as tabelas abaixo fornecem o **dicionário de tradução e responsabilidade de cada arquivo e variável em português autoexplicativo**.

---

### Mapeamento de Arquivos do Backend

| Caminho do Arquivo                                                  | Componente / Papel                     | Responsabilidade em Português Autoexplicativo                                                                                                                                           |
| :------------------------------------------------------------------ | :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/server.ts`                                                     | Servidor HTTP Principal                | Inicializa o servidor Express na porta configurada (`PORT`), escuta requisições e gerencia o desligamento gracioso (_graceful shutdown_) desconectando o banco com segurança.           |
| `src/app.ts`                                                        | Configuração da Aplicação              | Registra middlewares globais (JSON body parser, Swagger UI), rotas da API e o middleware global de tratamento de exceções.                                                              |
| `src/config/env.ts`                                                 | Validador de Variáveis de Ambiente     | Valida estritamente via Zod as variáveis do arquivo `.env` e exporta um objeto tipado com acesso sob demanda (_lazy proxy_).                                                            |
| `src/shared/database/mongoClient.ts`                                | Conexão com o Banco de Dados           | Implementa padrão Singleton para o cliente oficial do MongoDB (`MongoClient`), gerenciando conexão e fechamento seguro da sessão.                                                       |
| `src/shared/database/seed.ts`                                       | Carga Inicial de Demonstração          | Popula o banco com 10 locais de demonstração abrangendo todas as categorias de forma não-destrutiva (preserva dados existentes e suporta `--clean`).                                    |
| `src/shared/errors/AppError.ts`                                     | Hierarquia Tipada de Erros             | Classes de erro da aplicação mapeadas para códigos HTTP: `BadRequestError` (400), `NotFoundError` (404), `ConflictError` (409), `ValidationError` (422) e `ExternalServiceError` (502). |
| `src/shared/middlewares/errorHandler.ts`                            | Interceptador Global de Erros          | Middleware final do Express que captura qualquer falha, formata erros do Zod e erros de domínio, retornando respostas JSON limpas sem expor dados internos em produção.                 |
| `src/modules/places/domain/Place.ts`                                | Entidades e Tipos de Domínio de Locais | Define as categorias permitidas, ambientes, GeoJSON `Point`, matriz de compatibilidade e o modelo do documento `PlaceDocument`.                                                         |
| `src/modules/places/application/ports/PlaceRepository.ts`           | Contrato do Repositório (Porta DIP)    | Interface abstrata que define os métodos de acesso a dados (`create`, `findById`, `findAll`, `findNearby`, `update`, `delete`), isolando o domínio do banco.                            |
| `src/modules/places/application/CreatePlaceUseCase.ts`              | Caso de Uso: Cadastrar Local           | Executa as regras **RN-01** (validação de compatibilidade categoria ↔ ambiente) e **RN-03** (bloqueio determinístico de duplicatas a até 100 metros).                                   |
| `src/modules/places/application/GetPlaceByIdUseCase.ts`             | Caso de Uso: Consultar Local por ID    | Executa a regra **RN-02** para busca individual de um local, lançando `NotFoundError` caso o ID não exista no banco.                                                                    |
| `src/modules/places/application/ListPlacesUseCase.ts`               | Caso de Uso: Listar Locais             | Executa a regra **RN-02** para listagem pública paginada com metadados (`page`, `limit`, `total`, `totalPages`) e filtros opcionais por categoria e ambiente.                           |
| `src/modules/places/application/UpdatePlaceUseCase.ts`              | Caso de Uso: Editar Local              | Executa a **RN-04** (validação dos campos editados) e a **RN-05** (limite de 1 edição por dia em fuso UTC com garantia atômica sob concorrência).                                       |
| `src/modules/places/application/DeletePlaceUseCase.ts`              | Caso de Uso: Excluir Local             | Executa a regra **RN-06** para remoção física definitiva (_hard delete_) do documento no MongoDB.                                                                                       |
| `src/modules/places/infrastructure/MongoPlaceRepository.ts`         | Repositório MongoDB de Locais          | Implementa a interface do repositório utilizando o driver oficial do MongoDB, criando o índice geoespacial `2dsphere` e executando buscas com `$geoWithin` e `$centerSphere`.           |
| `src/modules/places/presentation/PlaceController.ts`                | Controlador HTTP de Locais             | Camada de transporte Express: recebe requisições HTTP, valida payloads com Zod, aciona os Casos de Uso e retorna os códigos de status adequados (200, 201, 204).                        |
| `src/modules/places/presentation/placesRouter.ts`                   | Roteador e Raiz de Composição          | Instancia e conecta todas as dependências do módulo de locais e clima (Injeção de Dependências) e associa as rotas aos métodos dos controladores.                                       |
| `src/modules/places/presentation/schemas/PlaceSchemas.ts`           | Esquemas Zod de Validação de Entrada   | Schemas de validação em tempo de execução para cadastro (`POST`), edição (`PATCH`, exigindo `lat` e `lon` em conjunto) e listagem (`GET`).                                              |
| `src/modules/weather/domain/Weather.ts`                             | Entidades e Tipos Meteorológicos       | Interfaces que representam os dados de previsão do tempo: `WeatherForecast`, `TemperatureInfo` e `PrecipitationInfo`.                                                                   |
| `src/modules/weather/application/ports/WeatherPorts.ts`             | Contratos Meteorológicos (Portas DIP)  | Interfaces abstratas `WeatherService` (consulta ao provedor externo) e `WeatherCacheRepository` (persistência do cache).                                                                |
| `src/modules/weather/application/GetWeatherForecastUseCase.ts`      | Caso de Uso: Previsão do Tempo         | Executa a regra **RN-07**: consulta em cache por coordenadas arredondadas a 2 casas, fallback para o provedor externo e tolerância a falhas.                                            |
| `src/modules/weather/infrastructure/MongoWeatherCacheRepository.ts` | Repositório de Cache no MongoDB        | Implementa o cache na coleção `weather_cache` com índice de expiração automática TTL de 3600 segundos (1 hora).                                                                         |
| `src/modules/weather/infrastructure/OpenMeteoService.ts`            | Cliente da API Open-Meteo              | Consulta a API pública do Open-Meteo Forecast com validação estrita via Zod (`OpenMeteoDailyResponseSchema`), sem fallbacks artificiais e com atribuição CC BY 4.0.                     |
| `src/modules/weather/presentation/WeatherController.ts`             | Controlador HTTP de Previsão           | Trata a rota `GET /places/:id/weather`, obtendo as coordenadas do local e retornando a previsão agregada.                                                                               |
| `src/docs/openapi.ts`                                               | Especificação OpenAPI 3.1              | Documento completo da especificação dos contratos REST disponibilizado no Swagger UI.                                                                                                   |

---

### Dicionário de Variáveis, Entidades e Campos

| Termo em Inglês (Código)           | Tipo de Dado          | Tradução e Significado Autoexplicativo em Português                                                                               |
| :--------------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `id` / `_id`                       | `ObjectId` / `string` | **Identificador Único:** Código identificador imutável gerado automaticamente pelo MongoDB para cada local cadastrado.            |
| `name`                             | `string`              | **Nome do Local:** Nome oficial ou popular do local (mínimo 3, máximo 100 caracteres).                                            |
| `shortDescription` / `description` | `string`              | **Descrição Curta:** Texto descritivo destacando os atrativos naturais ou urbanos (mínimo 10, máximo 500 caracteres).             |
| `category`                         | `PlaceCategory`       | **Categoria do Local:** Tipo de ambiente/atividade (ex.: trilha, parque, mirante, cachoeira).                                     |
| `environment`                      | `PlaceEnvironment`    | **Classificação Ambiental:** Classificação do local em `nature` (natureza) ou `urban` (urbano).                                   |
| `lat`                              | `number`              | **Latitude Geográfica:** Coordenada angular de posição norte-sul (-90 a 90).                                                      |
| `lon`                              | `number`              | **Longitude Geográfica:** Coordenada angular de posição leste-oeste (-180 a 180).                                                 |
| `location`                         | `GeoJsonPoint`        | **Objeto Geoespacial:** Formato oficial GeoJSON `Point` com a ordem obrigatória `[longitude, latitude]`, indexado com `2dsphere`. |
| `tags`                             | `string[]`            | **Etiquetas Temáticas:** Palavras-chave opcionais para categorização e busca rápida.                                              |
| `lastEditedAt`                     | `Date`                | **Data da Última Edição:** Carimbo de data/hora em fuso **UTC** da edição mais recente (usado para garantir o limite da RN-05).   |
| `createdAt`                        | `Date`                | **Data de Criação:** Carimbo de data/hora em que o local foi registrado originalmente.                                            |
| `updatedAt`                        | `Date`                | **Data de Atualização:** Carimbo de data/hora da última alteração de qualquer campo do documento.                                 |
| `page`                             | `number`              | **Número da Página:** Índice da página atual na paginação da listagem pública (padrão: 1).                                        |
| `limit`                            | `number`              | **Limite por Página:** Quantidade máxima de registros retornados por página (padrão: 20, máximo: 100).                            |
| `total`                            | `number`              | **Total de Registros:** Contagem total de locais existentes no banco de dados que atendem aos filtros aplicados.                  |
| `totalPages`                       | `number`              | **Total de Páginas:** Quantidade total de páginas disponíveis calculada com base no total e no limite.                            |
| `temperature.max`                  | `number`              | **Temperatura Máxima:** Pico de temperatura previsto para o dia em graus Celsius (°C).                                            |
| `temperature.min`                  | `number`              | **Temperatura Mínima:** Menor temperatura prevista para o dia em graus Celsius (°C).                                              |
| `precipitation.sum`                | `number`              | **Volume de Chuva:** Quantidade total de precipitação acumulada prevista para o dia em milímetros (mm).                           |
| `precipitation.probability`        | `number`              | **Probabilidade de Chuva:** Chance percentual máxima de chuva ao longo do dia (0 a 100%).                                         |
| `sunrise`                          | `string`              | **Nascer do Sol:** Horário previsto para o nascer do sol em formato ISO-8601 (`YYYY-MM-DDTHH:mm`).                                |
| `sunset`                           | `string`              | **Pôr do Sol:** Horário previsto para o pôr do sol em formato ISO-8601 (`YYYY-MM-DDTHH:mm`).                                      |
| `attribution`                      | `string`              | **Atribuição Legal:** Texto obrigatório creditando o uso dos dados à Open-Meteo sob licença internacional CC BY 4.0.              |
| `PORT`                             | `number`              | **Porta do Servidor:** Porta TCP em que a API Express escuta as requisições (padrão: 3000).                                       |
| `MONGODB_URI`                      | `string`              | **URI de Conexão com MongoDB:** String de conexão com o banco de dados operacional da aplicação.                                  |
| `MONGODB_DB`                       | `string`              | **Nome do Banco Operacional:** Identificador da base de dados principal (`airdesafio`).                                           |
| `TEST_MONGODB_URI`                 | `string`              | **URI do Banco de Testes:** String de conexão exclusiva para os testes de integração com MongoDB, isolada da base operacional.    |
| `OPEN_METEO_BASE_URL`              | `string`              | **URL Base do Provedor de Clima:** Endereço da API pública da Open-Meteo (`https://api.open-meteo.com/v1`).                       |
| `WEATHER_CACHE_TTL_SECONDS`        | `number`              | **Tempo de Vida do Cache (TTL):** Período de validade da previsão do tempo em segundos (padrão: 3600 segundos = 1 hora).          |
| `DUPLICATE_RADIUS_METERS`          | `number`              | **Raio de Duplicidade:** Distância máxima em metros para identificar locais concorrentes da mesma categoria (padrão: 100 metros). |

---

### Dicionário de Categorias e Ambientes (RN-01)

| Código em Inglês   | Tradução em Português   | Ambientes Permitidos | Descrição de Uso                                                 |
| :----------------- | :---------------------- | :------------------- | :--------------------------------------------------------------- |
| `trail`            | Trilha                  | `nature`             | Percursos a pé por mata, serra ou montanha.                      |
| `waterfall`        | Cachoeira               | `nature`             | Quedas d'água naturais para banho e contemplação.                |
| `peak`             | Pico / Cume             | `nature`             | Pontos culminantes e topos de montanha.                          |
| `camp_site`        | Camping                 | `nature`             | Áreas designadas para acampamento ao ar livre.                   |
| `viewpoint`        | Mirante                 | `nature` ou `urban`  | Locais elevados com vista panorâmica ampla da paisagem.          |
| `beach`            | Praia                   | `nature` ou `urban`  | Faixas de areia litorâneas ou fluviais.                          |
| `nature_reserve`   | Reserva Biológica / APA | `nature` ou `urban`  | Áreas de preservação ambiental protegidas.                       |
| `lake`             | Lago / Lagoa            | `nature` ou `urban`  | Corpos de água doce cercados por terra.                          |
| `park`             | Parque                  | `urban`              | Parques públicos arborizados em centros urbanos.                 |
| `botanical_garden` | Jardim Botânico         | `urban`              | Jardins dedicados ao cultivo e preservação de espécies vegetais. |

---

## Mapeamento de Arquitetura e Dicionário de Termos do Backend

### Guia de Consulta da Documentação

Para navegar com clareza pelo projeto, utilize as fontes de informação conforme a sua necessidade:

1. **Documentação Funcional da API (Swagger UI):** Acesse [http://localhost:3000/api/docs](http://localhost:3000/api/docs) para visualizar os contratos REST interativos, schemas OpenAPI 3.1, códigos de resposta HTTP (200, 201, 204, 400, 404, 409, 422, 502) e executar testes diretamente pelo navegador.
2. **Mapeamento Técnico e Arquitetural (Tabelas abaixo):** Conforme a **Regra 5 do edital oficial** (_"Manter identificadores, caminhos, contratos, variáveis de ambiente, código e testes em inglês; documentação funcional pode ser em português"_), o código-fonte permanece em inglês, e as tabelas abaixo fornecem o **dicionário de tradução e responsabilidade de cada arquivo e variável em português autoexplicativo**.

---

### Mapeamento de Arquivos do Backend

| Caminho do Arquivo                                                  | Componente / Papel                     | Responsabilidade em Português Autoexplicativo                                                                                                                                           |
| :------------------------------------------------------------------ | :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/server.ts`                                                     | Servidor HTTP Principal                | Inicializa o servidor Express na porta configurada (`PORT`), escuta requisições e gerencia o desligamento gracioso (_graceful shutdown_) desconectando o banco com segurança.           |
| `src/app.ts`                                                        | Configuração da Aplicação              | Registra middlewares globais (JSON body parser, Swagger UI), rotas da API e o middleware global de tratamento de exceções.                                                              |
| `src/config/env.ts`                                                 | Validador de Variáveis de Ambiente     | Valida estritamente via Zod as variáveis do arquivo `.env` e exporta um objeto tipado com acesso sob demanda (_lazy proxy_).                                                            |
| `src/shared/database/mongoClient.ts`                                | Conexão com o Banco de Dados           | Implementa padrão Singleton para o cliente oficial do MongoDB (`MongoClient`), gerenciando conexão e fechamento seguro da sessão.                                                       |
| `src/shared/database/seed.ts`                                       | Carga Inicial de Demonstração          | Popula o banco com 10 locais de demonstração abrangendo todas as categorias de forma não-destrutiva (preserva dados existentes e suporta `--clean`).                                    |
| `src/shared/errors/AppError.ts`                                     | Hierarquia Tipada de Erros             | Classes de erro da aplicação mapeadas para códigos HTTP: `BadRequestError` (400), `NotFoundError` (404), `ConflictError` (409), `ValidationError` (422) e `ExternalServiceError` (502). |
| `src/shared/middlewares/errorHandler.ts`                            | Interceptador Global de Erros          | Middleware final do Express que captura qualquer falha, formata erros do Zod e erros de domínio, retornando respostas JSON limpas sem expor dados internos em produção.                 |
| `src/modules/places/domain/Place.ts`                                | Entidades e Tipos de Domínio de Locais | Define as categorias permitidas, ambientes, GeoJSON `Point`, matriz de compatibilidade e o modelo do documento `PlaceDocument`.                                                         |
| `src/modules/places/application/ports/PlaceRepository.ts`           | Contrato do Repositório (Porta DIP)    | Interface abstrata que define os métodos de acesso a dados (`create`, `findById`, `findAll`, `findNearby`, `update`, `delete`), isolando o domínio do banco.                            |
| `src/modules/places/application/CreatePlaceUseCase.ts`              | Caso de Uso: Cadastrar Local           | Executa as regras **RN-01** (validação de compatibilidade categoria ↔ ambiente) e **RN-03** (bloqueio determinístico de duplicatas a até 100 metros).                                   |
| `src/modules/places/application/GetPlaceByIdUseCase.ts`             | Caso de Uso: Consultar Local por ID    | Executa a regra **RN-02** para busca individual de um local, lançando `NotFoundError` caso o ID não exista no banco.                                                                    |
| `src/modules/places/application/ListPlacesUseCase.ts`               | Caso de Uso: Listar Locais             | Executa a regra **RN-02** para listagem pública paginada com metadados (`page`, `limit`, `total`, `totalPages`) e filtros opcionais por categoria e ambiente.                           |
| `src/modules/places/application/UpdatePlaceUseCase.ts`              | Caso de Uso: Editar Local              | Executa a **RN-04** (validação dos campos editados) e a **RN-05** (limite de 1 edição por dia em fuso UTC com garantia atômica sob concorrência).                                       |
| `src/modules/places/application/DeletePlaceUseCase.ts`              | Caso de Uso: Excluir Local             | Executa a regra **RN-06** para remoção física definitiva (_hard delete_) do documento no MongoDB.                                                                                       |
| `src/modules/places/infrastructure/MongoPlaceRepository.ts`         | Repositório MongoDB de Locais          | Implementa a interface do repositório utilizando o driver oficial do MongoDB, criando o índice geoespacial `2dsphere` e executando buscas com `$geoWithin` e `$centerSphere`.           |
| `src/modules/places/presentation/PlaceController.ts`                | Controlador HTTP de Locais             | Camada de transporte Express: recebe requisições HTTP, valida payloads com Zod, aciona os Casos de Uso e retorna os códigos de status adequados (200, 201, 204).                        |
| `src/modules/places/presentation/placesRouter.ts`                   | Roteador e Raiz de Composição          | Instancia e conecta todas as dependências do módulo de locais e clima (Injeção de Dependências) e associa as rotas aos métodos dos controladores.                                       |
| `src/modules/places/presentation/schemas/PlaceSchemas.ts`           | Esquemas Zod de Validação de Entrada   | Schemas de validação em tempo de execução para cadastro (`POST`), edição (`PATCH`, exigindo `lat` e `lon` em conjunto) e listagem (`GET`).                                              |
| `src/modules/weather/domain/Weather.ts`                             | Entidades e Tipos Meteorológicos       | Interfaces que representam os dados de previsão do tempo: `WeatherForecast`, `TemperatureInfo` e `PrecipitationInfo`.                                                                   |
| `src/modules/weather/application/ports/WeatherPorts.ts`             | Contratos Meteorológicos (Portas DIP)  | Interfaces abstratas `WeatherService` (consulta ao provedor externo) e `WeatherCacheRepository` (persistência do cache).                                                                |
| `src/modules/weather/application/GetWeatherForecastUseCase.ts`      | Caso de Uso: Previsão do Tempo         | Executa a regra **RN-07**: consulta em cache por coordenadas arredondadas a 2 casas, fallback para o provedor externo e tolerância a falhas.                                            |
| `src/modules/weather/infrastructure/MongoWeatherCacheRepository.ts` | Repositório de Cache no MongoDB        | Implementa o cache na coleção `weather_cache` com índice de expiração automática TTL de 3600 segundos (1 hora).                                                                         |
| `src/modules/weather/infrastructure/OpenMeteoService.ts`            | Cliente da API Open-Meteo              | Consulta a API pública do Open-Meteo Forecast com validação estrita via Zod (`OpenMeteoDailyResponseSchema`), sem fallbacks artificiais e com atribuição CC BY 4.0.                     |
| `src/modules/weather/presentation/WeatherController.ts`             | Controlador HTTP de Previsão           | Trata a rota `GET /places/:id/weather`, obtendo as coordenadas do local e retornando a previsão agregada.                                                                               |
| `src/docs/openapi.ts`                                               | Especificação OpenAPI 3.1              | Documento completo da especificação dos contratos REST disponibilizado no Swagger UI.                                                                                                   |

---

### Dicionário de Variáveis, Entidades e Campos

| Termo em Inglês (Código)           | Tipo de Dado          | Tradução e Significado Autoexplicativo em Português                                                                               |
| :--------------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `id` / `_id`                       | `ObjectId` / `string` | **Identificador Único:** Código identificador imutável gerado automaticamente pelo MongoDB para cada local cadastrado.            |
| `name`                             | `string`              | **Nome do Local:** Nome oficial ou popular do local (mínimo 3, máximo 100 caracteres).                                            |
| `shortDescription` / `description` | `string`              | **Descrição Curta:** Texto descritivo destacando os atrativos naturais ou urbanos (mínimo 10, máximo 500 caracteres).             |
| `category`                         | `PlaceCategory`       | **Categoria do Local:** Tipo de ambiente/atividade (ex.: trilha, parque, mirante, cachoeira).                                     |
| `environment`                      | `PlaceEnvironment`    | **Classificação Ambiental:** Classificação do local em `nature` (natureza) ou `urban` (urbano).                                   |
| `lat`                              | `number`              | **Latitude Geográfica:** Coordenada angular de posição norte-sul (-90 a 90).                                                      |
| `lon`                              | `number`              | **Longitude Geográfica:** Coordenada angular de posição leste-oeste (-180 a 180).                                                 |
| `location`                         | `GeoJsonPoint`        | **Objeto Geoespacial:** Formato oficial GeoJSON `Point` com a ordem obrigatória `[longitude, latitude]`, indexado com `2dsphere`. |
| `tags`                             | `string[]`            | **Etiquetas Temáticas:** Palavras-chave opcionais para categorização e busca rápida.                                              |
| `lastEditedAt`                     | `Date`                | **Data da Última Edição:** Carimbo de data/hora em fuso **UTC** da edição mais recente (usado para garantir o limite da RN-05).   |
| `createdAt`                        | `Date`                | **Data de Criação:** Carimbo de data/hora em que o local foi registrado originalmente.                                            |
| `updatedAt`                        | `Date`                | **Data de Atualização:** Carimbo de data/hora da última alteração de qualquer campo do documento.                                 |
| `page`                             | `number`              | **Número da Página:** Índice da página atual na paginação da listagem pública (padrão: 1).                                        |
| `limit`                            | `number`              | **Limite por Página:** Quantidade máxima de registros retornados por página (padrão: 20, máximo: 100).                            |
| `total`                            | `number`              | **Total de Registros:** Contagem total de locais existentes no banco de dados que atendem aos filtros aplicados.                  |
| `totalPages`                       | `number`              | **Total de Páginas:** Quantidade total de páginas disponíveis calculada com base no total e no limite.                            |
| `temperature.max`                  | `number`              | **Temperatura Máxima:** Pico de temperatura previsto para o dia em graus Celsius (°C).                                            |
| `temperature.min`                  | `number`              | **Temperatura Mínima:** Menor temperatura prevista para o dia em graus Celsius (°C).                                              |
| `precipitation.sum`                | `number`              | **Volume de Chuva:** Quantidade total de precipitação acumulada prevista para o dia em milímetros (mm).                           |
| `precipitation.probability`        | `number`              | **Probabilidade de Chuva:** Chance percentual máxima de chuva ao longo do dia (0 a 100%).                                         |
| `sunrise`                          | `string`              | **Nascer do Sol:** Horário previsto para o nascer do sol em formato ISO-8601 (`YYYY-MM-DDTHH:mm`).                                |
| `sunset`                           | `string`              | **Pôr do Sol:** Horário previsto para o pôr do sol em formato ISO-8601 (`YYYY-MM-DDTHH:mm`).                                      |
| `attribution`                      | `string`              | **Atribuição Legal:** Texto obrigatório creditando o uso dos dados à Open-Meteo sob licença internacional CC BY 4.0.              |
| `PORT`                             | `number`              | **Porta do Servidor:** Porta TCP em que a API Express escuta as requisições (padrão: 3000).                                       |
| `MONGODB_URI`                      | `string`              | **URI de Conexão com MongoDB:** String de conexão com o banco de dados operacional da aplicação.                                  |
| `MONGODB_DB`                       | `string`              | **Nome do Banco Operacional:** Identificador da base de dados principal (`airdesafio`).                                           |
| `TEST_MONGODB_URI`                 | `string`              | **URI do Banco de Testes:** String de conexão exclusiva para os testes de integração com MongoDB, isolada da base operacional.    |
| `OPEN_METEO_BASE_URL`              | `string`              | **URL Base do Provedor de Clima:** Endereço da API pública da Open-Meteo (`https://api.open-meteo.com/v1`).                       |
| `WEATHER_CACHE_TTL_SECONDS`        | `number`              | **Tempo de Vida do Cache (TTL):** Período de validade da previsão do tempo em segundos (padrão: 3600 segundos = 1 hora).          |
| `DUPLICATE_RADIUS_METERS`          | `number`              | **Raio de Duplicidade:** Distância máxima em metros para identificar locais concorrentes da mesma categoria (padrão: 100 metros). |

---

### Dicionário de Categorias e Ambientes (RN-01)

| Código em Inglês   | Tradução em Português   | Ambientes Permitidos | Descrição de Uso                                                 |
| :----------------- | :---------------------- | :------------------- | :--------------------------------------------------------------- |
| `trail`            | Trilha                  | `nature`             | Percursos a pé por mata, serra ou montanha.                      |
| `waterfall`        | Cachoeira               | `nature`             | Quedas d'água naturais para banho e contemplação.                |
| `peak`             | Pico / Cume             | `nature`             | Pontos culminantes e topos de montanha.                          |
| `camp_site`        | Camping                 | `nature`             | Áreas designadas para acampamento ao ar livre.                   |
| `viewpoint`        | Mirante                 | `nature` ou `urban`  | Locais elevados com vista panorâmica ampla da paisagem.          |
| `beach`            | Praia                   | `nature` ou `urban`  | Faixas de areia litorâneas ou fluviais.                          |
| `nature_reserve`   | Reserva Biológica / APA | `nature` ou `urban`  | Áreas de preservação ambiental protegidas.                       |
| `lake`             | Lago / Lagoa            | `nature` ou `urban`  | Corpos de água doce cercados por terra.                          |
| `park`             | Parque                  | `urban`              | Parques públicos arborizados em centros urbanos.                 |
| `botanical_garden` | Jardim Botânico         | `urban`              | Jardins dedicados ao cultivo e preservação de espécies vegetais. |

---

## Coleção de Testes no Postman

Para facilitar a validação imediata de todo o ciclo de vida da API, uma coleção nativa do Postman está incluída na raiz do projeto:

📁 **`roles-api.postman_collection.json`**

### Como Importar no Postman:

1. Abra o Postman e clique no botão **Import**.
2. Arraste o arquivo `roles-api.postman_collection.json` para dentro do Postman.
3. A coleção **"Rolês API — AI/R Fellowship"** será carregada com as seguintes 9 requisições prontas:

|  #  | Requisição                            | Método & Rota                               |    Resultado Esperado     |
| :-: | :------------------------------------ | :------------------------------------------ | :-----------------------: |
|  0  | Health Check                          | `GET /health`                               |         `200 OK`          |
|  1  | Cadastrar Local                       | `POST /places`                              |       `201 Created`       |
|  2  | Tentar Duplicata Próxima              | `POST /places`                              |  `409 Conflict` (RN-03)   |
|  3  | Listar Locais com Paginação e Filtros | `GET /places?page=1&limit=10&category=park` |     `200 OK` (RN-02)      |
|  4  | Consultar Ficha do Local por ID       | `GET /places/:id`                           |     `200 OK` (RN-02)      |
|  5  | Editar Local (1ª vez no dia)          | `PATCH /places/:id`                         |     `200 OK` (RN-04)      |
|  6  | Tentar Segunda Edição no Mesmo Dia    | `PATCH /places/:id`                         | `400 Bad Request` (RN-05) |
|  7  | Consultar Previsão do Tempo           | `GET /places/:id/weather`                   |     `200 OK` (RN-07)      |
|  8  | Excluir Local Definitivamente         | `DELETE /places/:id`                        | `204 No Content` (RN-06)  |

> [!TIP]
> **Fluxo automatizado e variáveis na coleção:**
>
> - Ao executar a requisição **1. Cadastrar Local**, o script de teste do Postman captura o `id` retornado e atualiza automaticamente a variável de coleção `{{placeId}}`.
> - As requisições seguintes (4 a 8) consomem `{{placeId}}` de forma encadeada. Caso queira testar com outro local, a requisição **3. Listar Locais** também sincroniza `{{placeId}}` com o primeiro local retornado.
> - **Respostas esperadas do fluxo:**
>   - A requisição **2** valida a **RN-03** e **deve** retornar `409 Conflict` (comprovando a prevenção de duplicidade).
>   - A requisição **6** valida a **RN-05** e **deve** retornar `400 Bad Request` (comprovando o bloqueio de mais de 1 edição no mesmo dia UTC).

---

## Evidências Visuais dos Testes no Insomnia

Abaixo estão registradas as evidências reais de execução no **Insomnia**, comprovando o ciclo de vida completo da API e a validação funcional de todas as regras de negócio do edital (**RN-01 a RN-07**):

|   #   | Regra / Operação                     | Método & Rota             |    Status HTTP    | Resumo da Validação                                                             |
| :---: | :----------------------------------- | :------------------------ | :---------------: | :------------------------------------------------------------------------------ |
| **0** | **Health Check**                     | `GET /health`             |     `200 OK`      | Verificação de integridade do serviço HTTP sem dependências bloqueantes.        |
| **1** | **RN-01: Cadastro de Local**         | `POST /places`            |   `201 Created`   | Criação com persistência geoespacial GeoJSON `Point` e índice `2dsphere`.       |
| **2** | **RN-03: Prevenção de Duplicidade**  | `POST /places`            |  `409 Conflict`   | Bloqueio determinístico por proximidade (≤ 100m) e similaridade de nome.        |
| **3** | **RN-02: Listagem Pública**          | `GET /places`             |     `200 OK`      | Consulta paginada (`page`, `limit`) com filtros por categoria e ambiente.       |
| **4** | **RN-02: Consulta por ID**           | `GET /places/:id`         |     `200 OK`      | Retorno da ficha completa do local recém-cadastrado via identificador único.    |
| **5** | **RN-04: Edição de Local (1ª vez)**  | `PATCH /places/:id`       |     `200 OK`      | Atualização atômica de campos permitidos mantendo o identificador imutável.     |
| **6** | **RN-05: Limite Diário (2ª Edição)** | `PATCH /places/:id`       | `400 Bad Request` | Bloqueio por limite temporal: no máximo 1 edição por dia no fuso universal UTC. |
| **7** | **RN-07: Previsão do Tempo**         | `GET /places/:id/weather` |     `200 OK`      | Integração em tempo real com Open-Meteo, cache TTL e atribuição CC BY 4.0.      |
| **8** | **RN-06: Exclusão Definitiva**       | `DELETE /places/:id`      | `204 No Content`  | Remoção física definitiva (_hard delete_) do documento no MongoDB.              |

## Evidências Visuais dos Testes no Insomnia

Abaixo estão registradas as evidências reais de execução no **Insomnia**, comprovando o ciclo de vida completo da API e a validação funcional de todas as regras de negócio do edital (**RN-01 a RN-07**):

|   #   | Regra / Operação                     | Método & Rota             |    Status HTTP    | Resumo da Validação                                                             |
| :---: | :----------------------------------- | :------------------------ | :---------------: | :------------------------------------------------------------------------------ |
| **0** | **Health Check**                     | `GET /health`             |     `200 OK`      | Verificação de integridade do serviço HTTP sem dependências bloqueantes.        |
| **1** | **RN-01: Cadastro de Local**         | `POST /places`            |   `201 Created`   | Criação com persistência geoespacial GeoJSON `Point` e índice `2dsphere`.       |
| **2** | **RN-03: Prevenção de Duplicidade**  | `POST /places`            |  `409 Conflict`   | Bloqueio determinístico por proximidade (≤ 100m) e similaridade de nome.        |
| **3** | **RN-02: Listagem Pública**          | `GET /places`             |     `200 OK`      | Consulta paginada (`page`, `limit`) com filtros por categoria e ambiente.       |
| **4** | **RN-02: Consulta por ID**           | `GET /places/:id`         |     `200 OK`      | Retorno da ficha completa do local recém-cadastrado via identificador único.    |
| **5** | **RN-04: Edição de Local (1ª vez)**  | `PATCH /places/:id`       |     `200 OK`      | Atualização atômica de campos permitidos mantendo o identificador imutável.     |
| **6** | **RN-05: Limite Diário (2ª Edição)** | `PATCH /places/:id`       | `400 Bad Request` | Bloqueio por limite temporal: no máximo 1 edição por dia no fuso universal UTC. |
| **7** | **RN-07: Previsão do Tempo**         | `GET /places/:id/weather` |     `200 OK`      | Integração em tempo real com Open-Meteo, cache TTL e atribuição CC BY 4.0.      |
| **8** | **RN-06: Exclusão Definitiva**       | `DELETE /places/:id`      | `204 No Content`  | Remoção física definitiva (_hard delete_) do documento no MongoDB.              |

---

### Galeria Detalhada das Capturas

<details>
<summary><b>0. Health Check — <code>200 OK</code></b> <i>(Clique para expandir)</i></summary>
<br>
Validação de disponibilidade do serviço HTTP.

![00. Health Check](docs/insomnia/00-health-check.jpeg)
</details>

<details>
<summary><b>1. Cadastrar Local (RN-01) — <code>201 Created</code></b> <i>(Clique para expandir)</i></summary>
<br>
Criação do local com persistência no MongoDB, coordenadas GeoJSON e índice geoespacial.

![01. Cadastrar Local](docs/insomnia/01-cadastrar-local-rn01.jpeg)
</details>

<details>
<summary><b>2. Tentar Cadastrar Duplicata Próxima (RN-03) — <code>409 Conflict</code></b> <i>(Clique para expandir)</i></summary>
<br>
Bloqueio determinístico de duplicata a menos de 100 metros com nome similar na mesma categoria.

![02. Tentar Cadastrar Duplicata Próxima](docs/insomnia/02-tentar-duplicata-rn03.jpeg)
</details>

<details>
<summary><b>3. Listar Locais com Paginação e Filtros (RN-02) — <code>200 OK</code></b> <i>(Clique para expandir)</i></summary>
<br>
Listagem pública com suporte a filtros de categoria, ambiente e paginação.

![03. Listar Locais com Paginação e Filtros](docs/insomnia/03-listar-locais-rn02.jpeg)
</details>

<details>
<summary><b>4. Consultar Ficha do Local por ID (RN-02) — <code>200 OK</code></b> <i>(Clique para expandir)</i></summary>
<br>
Consulta completa do local utilizando o ID gerado pelo MongoDB.

![04. Consultar Ficha do Local por ID](docs/insomnia/04-consultar-por-id-rn02.jpeg)
</details>

<details>
<summary><b>5. Editar Local - 1ª vez no dia (RN-04) — <code>200 OK</code></b> <i>(Clique para expandir)</i></summary>
<br>
Edição bem-sucedida respeitando as validações da RN-01 e atualizando o carimbo `lastEditedAt`.

![05. Editar Local](docs/insomnia/05-editar-local-rn04.jpeg)
</details>

<details>
<summary><b>6. Tentar Segunda Edição no Mesmo Dia (RN-05) — <code>400 Bad Request</code></b> <i>(Clique para expandir)</i></summary>
<br>
Bloqueio automático de segunda edição no mesmo dia UTC com mensagem amigável em português.

![06. Tentar Segunda Edição no Mesmo Dia](docs/insomnia/06-segunda-edicao-bloqueada-rn05.jpeg)
</details>

<details>
<summary><b>7. Consultar Previsão do Tempo (RN-07) — <code>200 OK</code></b> <i>(Clique para expandir)</i></summary>
<br>
Previsão meteorológica obtida sob demanda via Open-Meteo Forecast, com temperaturas, precipitação, sol e atribuição CC BY 4.0.

![07. Consultar Previsão do Tempo](docs/insomnia/07-consultar-previsao-tempo-rn07.jpeg)
</details>

<details>
<summary><b>8. Excluir Local Definitivamente (RN-06) — <code>204 No Content</code></b> <i>(Clique para expandir)</i></summary>
<br>
Exclusão física definitiva (*hard delete*), liberando o recurso no banco de dados.

![08. Excluir Local](docs/insomnia/08-excluir-local-rn06.jpeg)
</details>

---

## Interface Visual do Banco (Mongo Express)

Ao utilizar o Docker Compose, a interface web do **Mongo Express** é iniciada automaticamente para visualização das coleções do MongoDB com **autenticação básica ativada**:

👉 **Painel Web:** [http://localhost:8081](http://localhost:8081)  
🔑 **Credenciais:** Configuradas em `.env` (`MONGO_EXPRESS_USER` e `MONGO_EXPRESS_PASSWORD`).

Nesse painel é possível:

- Navegar pelo banco de dados `airdesafio`;
- Visualizar os documentos da coleção `places` (com o índice geoespacial `places_location_2dsphere`);
- Visualizar o cache meteorológico na coleção `weather_cache` (com índice TTL de 3600 segundos).

---

## Suíte de Testes Automatizados (38/38 Passando)

A suíte de testes foi construída com o Test Runner nativo do Node.js (`node:test`) em conjunto com `tsx`, proporcionando execução ultrarrápida sem dependências pesadas de frameworks externos:

```bash
# Executa todos os 38 testes (unitários, casos de uso, validação meteorológica e integração MongoDB)
npm test

# Executa apenas os testes unitários e de casos de uso (não requer banco externo)
npm run test:unit

# Executa os testes de integração direta contra o MongoDB real
npm run test:integration
```

### Cobertura da Suíte

1. **Health Check (`tests/health.test.ts`):** Validação de disponibilidade do serviço HTTP sem dependência de banco de dados (1 teste).
2. **Validação Estrita Open-Meteo (`tests/open-meteo.service.test.ts`):** Validação com Zod de campos obrigatórios, rejeição de ausência de dados, detecção de valores não-finitos, erros HTTP 429 e 500, e ausência de fallbacks artificiais (11 testes).
3. **Casos de Uso de Locais (`tests/places.use-cases.test.ts`):** RN-01 a RN-06 com repositório em memória, testando compatibilidade, duplicidade, limite diário atômico UTC e hard delete (9 testes).
4. **Casos de Uso Meteorológicos (`tests/weather.use-cases.test.ts`):** RN-07 com arredondamento de coordenadas a 2 casas, cache e tolerância a falhas (4 testes).
5. **Integração HTTP REST (`tests/places.api.test.ts`):** Ciclo completo via chamadas HTTP reais na camada Express (7 testes).
6. **Integração com MongoDB Real (`tests/integration/mongo.integration.test.ts`):** Operações reais no banco de dados (6 testes):
   - **A. Persistência de Locais:** Ciclo completo CRUD diretamente no MongoDB;
   - **B. Geolocalização:** Criação e garantia do índice `2dsphere`, armazenamento GeoJSON `[lon, lat]`, consulta de proximidade `$geoWithin` / `$centerSphere` e rejeição de duplicatas RN-03 a $\le 100\text{ m}$;
   - **C. Concorrência Atômica RN-05:** Disparo de requisições simultâneas reais contra o MongoDB comprovando que apenas 1 atualização é aceita no mesmo dia UTC;
   - **D. Cache e Índice TTL:** Persistência de previsões e validação do índice TTL com expiração automática de 3600 segundos.

#### Segurança e Isolamento dos Testes de Integração

- **Variável Exclusiva (`TEST_MONGODB_URI`):** Os testes de integração **nunca** utilizam a variável `MONGODB_URI` da aplicação, eliminando qualquer risco de apontamento acidental para a base operacional.
- **Banco de Dados Exclusivo (`airdesafio_integration_test`):** Todas as operações são executadas em banco isolado.
- **Trava de Segurança Anti-Destruição:** A suíte valida programmaticamente o nome do banco antes de qualquer operação destrutiva (`deleteMany`); caso o nome seja idêntico ao banco da aplicação (`MONGODB_DB`) ou não contenha identificador de teste (`*_test`), a execução é abortada imediatamente com erro fatal.
- **Sem Credenciais Hardcoded:** Nenhuma URI de conexão ou credencial de banco é escrita no código-fonte.
- **Comportamento em CI vs. Local:** No ambiente local, se `TEST_MONGODB_URI` não estiver configurada, a suíte é ignorada com aviso claro (`skip`). No GitHub Actions (`CI=true`), a ausência de conexão ou da variável provoca falha imediata da pipeline, impedindo aprovações falsas.

### Resultados da Execução dos Testes:

```text
TAP version 13
# Subtest: GET /health returns the HTTP service status without MongoDB
ok 1 - GET /health returns the HTTP service status without MongoDB

# Subtest: MongoDB Real Integration Tests
    ok 1 - A. Persistência de locais (CRUD no MongoDB real)
    ok 2 - B. Geolocalização e índice 2dsphere
    ok 3 - C. RN-05 — Limite diário de edição atômico sob concorrência real
    ok 4 - D. Cache meteorológico e índice TTL no MongoDB real
ok 2 - MongoDB Real Integration Tests

# Subtest: OpenMeteoService — Strict Validation & Error Handling
    ok 1 - retorna WeatherForecast completo e tipado em resposta meteorológica válida
    ok 2 - lança ExternalServiceError na ausência de temperatura máxima
    ok 3 - lança ExternalServiceError na ausência de temperatura mínima
    ok 4 - lança ExternalServiceError na ausência de volume de precipitação
    ok 5 - lança ExternalServiceError na ausência de probabilidade de precipitação
    ok 6 - lança ExternalServiceError na ausência de nascer do sol ou pôr do sol
    ok 7 - lança ExternalServiceError quando valores numéricos não forem finitos (NaN, Infinity, strings)
    ok 8 - lança ExternalServiceError em resposta com erro HTTP 429 (Rate Limit)
    ok 9 - lança ExternalServiceError em resposta com erro HTTP 500 (Server Error)
    ok 10 - lança ExternalServiceError quando a resposta externa tiver estrutura inesperada ou vazia
    ok 11 - schema rejeita diretamente dados incompletos ou formatos de data inválidos
ok 3 - OpenMeteoService — Strict Validation & Error Handling

# Subtest: Places HTTP REST API Integration
    ok 1 - GET /api/docs/json returns valid OpenAPI 3.1 schema
    ok 2 - POST /places creates a valid place (RN-01)
    ok 3 - POST /places returns 422 on invalid category-environment pairing
    ok 4 - POST /places returns 409 on duplicate place nearby (RN-03)
    ok 5 - GET /places lists places with pagination and filtering (RN-02)
    ok 6 - GET /places/:id and PATCH /places/:id and DELETE /places/:id lifecycle (RN-02, RN-04, RN-05, RN-06)
    ok 7 - PATCH /places/:id rejects partial coordinates when only lat or lon is provided (422)
ok 4 - Places HTTP REST API Integration

# Subtest: Places Use Cases
    ok 1 - RN-01: Cadastra um local válido com categoria e ambiente compatíveis
    ok 2 - RN-01: Rejeita cadastro quando categoria e ambiente são incompatíveis
    ok 3 - RN-03: Rejeita cadastro de duplicata por proximidade <= 100m e nome semelhante
    ok 4 - RN-03: Permite cadastro de local próximo se a categoria for diferente
    ok 5 - RN-02: Lista locais públicos com paginação e filtro por categoria
    ok 6 - RN-02: Consulta local por ID existente e lança NotFoundError para inexistente
    ok 7 - RN-04 & RN-05: Permite editar campos e impede mais de uma edição no mesmo dia UTC
    ok 8 - RN-05: Protege atomicamente contra edições simultâneas concorrentes
    ok 9 - RN-06: Exclui um local existente (hard delete) e falha em segunda exclusão
ok 5 - Places Use Cases

# Subtest: Weather Use Cases (RN-07)
    ok 1 - RN-07: Obtém previsão com precipitação, temperatura, sol e atribuição CC BY 4.0
    ok 2 - RN-07: Utiliza cache para coordenadas arredondadas a 2 casas decimais
    ok 3 - RN-07: Propaga ExternalServiceError em caso de falha externa (429 / 5xx)
    ok 4 - RN-07: Falha na leitura do cache não interrompe a consulta ao provedor externo
ok 6 - Weather Use Cases (RN-07)

1..6
# tests 38
# suites 9
# pass 38
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

---

## Como Executar o Projeto

### Pré-requisitos

- **Node.js 22 LTS** e **npm**
- **Docker Desktop** (opcional, caso queira rodar o MongoDB via container)

---

### Opção 1: Via Docker Compose (Recomendado)

O arquivo `docker-compose.yml` orquestra o MongoDB com autenticação, o painel Mongo Express e a própria API.

1. **Inicie o MongoDB e o Mongo Express:**
   ```bash
   docker compose up -d mongodb mongo-express
   ```
2. **Execute a carga de demonstração (Seed):**
   ```bash
   npm run seed
   ```
3. **Inicie a API em modo desenvolvimento:**
   ```bash
   npm run dev
   ```

A API estará acessível em `http://localhost:3000` e o Swagger em `http://localhost:3000/api/docs`.

---

### Opção 2: Execução Local Direta (Sem Docker)

Caso já possua o MongoDB instalado localmente ou utilize uma instância na nuvem como o [MongoDB Atlas](https://www.mongodb.com/atlas):

1. **Instale as dependências:**
   ```bash
   npm ci
   ```
2. **Configure o `.env`:**
   Copie `.env.example` para `.env` e preencha as variáveis de conexão:
   ```dotenv
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/airdesafio
   MONGODB_DB=airdesafio
   TEST_MONGODB_URI=mongodb://localhost:27017/airdesafio_integration_test
   OPEN_METEO_BASE_URL=https://api.open-meteo.com/v1
   WEATHER_CACHE_TTL_SECONDS=3600
   DUPLICATE_RADIUS_METERS=100
   ```
3. **Popule os dados de demonstração:**
   ```bash
   npm run seed
   ```
4. **Inicie a aplicação:**
   ```bash
   npm run dev
   ```

---

## Carga Inicial de Dados (Seed Não-Destrutivo)

O projeto inclui um script de seed completo ([src/shared/database/seed.ts](file:///src/shared/database/seed.ts)) que popula o banco com **10 locais de demonstração** abrangendo todas as categorias e ambientes:

1. **Parque do Ibirapuera** (`park`, `urban` — São Paulo, SP)
2. **Jardim Botânico de São Paulo** (`botanical_garden`, `urban` — São Paulo, SP)
3. **Trilha da Pedra Bonita** (`trail`, `nature` — Rio de Janeiro, RJ)
4. **Cachoeira do Salto** (`waterfall`, `nature` — Ubatuba, SP)
5. **Pico das Agulhas Negras** (`peak`, `nature` — Itatiaia, RJ)
6. **Camping Recanto dos Pássaros** (`camp_site`, `nature` — Brotas, SP)
7. **Mirante Dona Marta** (`viewpoint`, `urban` — Rio de Janeiro, RJ)
8. **Praia Vermelha da Urca** (`beach`, `urban` — Rio de Janeiro, RJ)
9. **Lagoa Rodrigo de Freitas** (`lake`, `urban` — Rio de Janeiro, RJ)
10. **Reserva Biológica de Paranapiacaba** (`nature_reserve`, `nature` — Santo André, SP)

### Execução Segura e Opções:

- **Modo Seguro (Padrão):** O script verifica se o local já existe antes de inserir, **nunca apagando dados existentes**:
  ```bash
  npm run seed
  ```
- **Modo Reset Completo (`--clean`):** Caso queira explicitamente limpar a coleção e redefinir o catálogo:
  ```bash
  npm run seed -- --clean
  ```

---

## Scripts npm

| Comando                    | Descrição                                                                                             |
| :------------------------- | :---------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Inicia o servidor HTTP em modo de desenvolvimento com hot-reload (`tsx watch`).                       |
| `npm run seed`             | Popula o banco com 10 locais de demonstração de diversas categorias.                                  |
| `npm run build`            | Compila o código TypeScript para a pasta `dist/`.                                                     |
| `npm start`                | Inicia o servidor em modo de produção a partir de `dist/server.js`.                                   |
| `npm test`                 | Executa a suíte completa de 38 testes automatizados (unitários, regras de negócio e integração real). |
| `npm run test:unit`        | Executa os testes unitários e de casos de uso (não requer serviço de banco externo).                  |
| `npm run test:integration` | Executa os testes de integração direta contra o MongoDB real.                                         |
| `npm run typecheck`        | Executa a checagem rigorosa de tipos TypeScript sem emitir arquivos (`tsc --noEmit`).                 |
| `npm run lint`             | Executa a verificação estática de código com o ESLint.                                                |
| `npm run format`           | Corrige a formatação de todo o projeto automaticamente via Prettier.                                  |
| `npm run format:check`     | Verifica se todos os arquivos estão em conformidade com o Prettier.                                   |

---

## Guia Rápido com cURL (Ciclo Completo)

Com o servidor rodando (`npm run dev`), você pode testar o fluxo completo via terminal:

### 1. Health Check

```bash
curl -X GET http://localhost:3000/health
```

### 2. Cadastrar Local (RN-01)

```bash
curl -X POST http://localhost:3000/places \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque Villa-Lobos",
    "shortDescription": "Parque urbano amplo com ciclovia, pistas de cooper e áreas verdes.",
    "category": "park",
    "environment": "urban",
    "lat": -23.5475,
    "lon": -46.7236
  }'
```

### 3. Tentar Cadastrar Duplicata Próxima (RN-03)

```bash
curl -X POST http://localhost:3000/places \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque Villa Lobos",
    "shortDescription": "Outra descrição do mesmo parque.",
    "category": "park",
    "environment": "urban",
    "lat": -23.5477,
    "lon": -46.7236
  }'
```

_Retorna HTTP 409 Conflict._

### 4. Listar Locais com Paginação e Filtros (RN-02)

```bash
curl -X GET "http://localhost:3000/places?category=park&environment=urban&page=1&limit=10"
```

### 5. Consultar Ficha do Local por ID (RN-02)

```bash
curl -X GET http://localhost:3000/places/<ID>
```

### 6. Editar Local (RN-04)

```bash
curl -X PATCH http://localhost:3000/places/<ID> \
  -H "Content-Type: application/json" \
  -d '{
    "shortDescription": "Parque com ciclovia, pistas de cooper, aluguel de bicicletas e áreas arborizadas."
  }'
```

### 7. Tentar Segunda Edição no Mesmo Dia (RN-05)

```bash
curl -X PATCH http://localhost:3000/places/<ID> \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque Villa-Lobos SP"
  }'
```

_Retorna HTTP 400 Bad Request avisando sobre o limite diário._

### 8. Consultar Previsão do Tempo (RN-07)

```bash
curl -X GET http://localhost:3000/places/<ID>/weather
```

### 9. Excluir Local Definitivamente (RN-06)

```bash
curl -X DELETE http://localhost:3000/places/<ID>
```

_Retorna HTTP 204 No Content._

---

## Qualidade e CI/CD

O repositório possui uma pipeline de Integração Contínua configurada no GitHub Actions (`.github/workflows/ci.yml`), executando automaticamente a cada push ou pull request nas branches `main` e `funcionalidades`:

1. `npm run typecheck` — 0 erros de tipos
2. `npm run lint` — 0 warnings ou erros
3. `npm run format:check` — 100% de conformidade com Prettier
4. `npm run build` — Compilação sem falhas
5. `npm test` — 38/38 testes passando (com serviço MongoDB nativo rodando no container da CI)

---

## Proposta de Arquitetura em Nuvem (AWS)

Para a evolução do projeto em escala de produção com alta disponibilidade, segurança em camadas, escalabilidade elástica e resiliência operacional, foi concebida a seguinte arquitetura em nuvem na **Amazon Web Services (AWS)** integrada ao **MongoDB Atlas**:

![Rolês API — Arquitetura Proposta em Nuvem (AWS)](docs/arquitetura/arquitetura-aws.png)

### Detalhamento dos Componentes e Fluxo da Arquitetura

#### 1. Entrada, Borda e Distribuição Global

- **Clientes e Usuários:** Aplicações web (navegador) e clientes mobile consomem a API de forma uniforme via HTTPS.
- **Amazon Route 53 (DNS):** Gerencia a resolução de nomes de domínio com alta disponibilidade, roteamento de baixa latência e suporte a failover global de saúde.
- **Amazon CloudFront (CDN):** Distribui o tráfego em pontos de presença globais (_edge locations_), realizando cache de rotas públicas de leitura (como a listagem e detalhes de locais) e acelerando o tráfego estático e dinâmico.
- **AWS WAF (Web Application Firewall):** Camada de proteção na borda contra ataques comuns da web (OWASP Top 10), mitigação de tráfego de bots maliciosos e regras de _rate limiting_ para proteger a API contra abusos e negação de serviço (DDoS).
- **AWS Certificate Manager (ACM):** Emissão e renovação automática de certificados SSL/TLS gerenciados para garantir tráfego criptografado fim a fim (HTTPS obrigatório).

#### 2. Roteamento e Balanceamento de Carga

- **Application Load Balancer (ALB):** Ponto único de entrada na **VPC** (Virtual Private Cloud). Recebe as requisições autenticadas da camada de borda, realiza a terminação TLS e distribui o tráfego de forma inteligente e balanceada entre as instâncias da aplicação distribuídas pelas Zonas de Disponibilidade, aplicando verificações contínuas de integridade (_health checks_ no endpoint `/health`).

#### 3. Computação Serverless Conteinerizada (VPC Privada & Multi-AZ)

- **VPC com Sub-redes Privadas:** A aplicação roda totalmente isolada da internet pública em sub-redes privadas distribuídas em múltiplas Zonas de Disponibilidade (**AZ A** e **AZ B**).
- **Amazon ECS com AWS Fargate:** Os containers Docker da aplicação são executados em modelo serverless gerenciado (_Fargate_), eliminando a sobrecarga de gerenciamento, patches de sistema operacional ou provisionamento de servidores EC2.
- **Auto Scaling Horizontal:** Políticas de escalabilidade automática ajustam dinamicamente a quantidade de tarefas Fargate em execução com base no consumo de CPU, memória ou volume de requisições concorrentes, garantindo resposta rápida a picos de tráfego e otimização de custos em períodos de baixa demanda.

#### 4. Camada de Dados Isolada e Resiliente (MongoDB Atlas via AWS PrivateLink)

- **AWS PrivateLink:** Conexão privada e dedicada entre a VPC da AWS e o cluster do MongoDB Atlas. O tráfego de banco de dados trafega exclusivamente pela rede interna da AWS, nunca sendo exposto à internet pública.
- **MongoDB Atlas Multi-AZ:** Cluster gerenciado configurado com réplicas distribuídas em múltiplas zonas:
  - **Nó Primário:** Responsável por operações atômicas de escrita e leituras consistentes.
  - **Réplicas Secundárias:** Garantem alta disponibilidade com failover automático e replicação de dados em tempo real.
  - Suporte nativo completo para indexação geoespacial **`2dsphere`** (GeoJSON) e índice de expiração automática **TTL** para cache da previsão meteorológica.
  - Backups contínuos automatizados com _Point-in-Time Recovery_ (PITR).

#### 5. Segurança, Gestão de Segredos e Conformidade

- **AWS Secrets Manager & Parameter Store:** Armazenamento seguro, centralizado e criptografado em repouso (AWS KMS) para credenciais sensíveis (URI do MongoDB, tokens e chaves de integração externa).
- **IAM Roles com Menor Privilégio:** As tarefas do ECS utilizam perfis de execução com permissões estritas para acesso aos segredos e injeção como variáveis de ambiente em tempo de inicialização, sem nenhum segredo versionado no código-fonte.

#### 6. Observabilidade e Telemetria de Produção

- **Amazon CloudWatch:**
  - **Métricas e Alarmes:** Coleta de métricas operacionais chave (latência p95/p99, vazão de requisições, contagem de erros HTTP 4xx/5xx, consumo de CPU/RAM) com alarmes para detecção preditiva de incidentes.
  - **CloudWatch Logs:** Agregação centralizada de logs estruturados em formato JSON gerados pelas tarefas da aplicação.
  - **Container Insights:** Visibilidade detalhada da performance e ciclo de vida dos containers ECS.

---

### Principais Benefícios da Solução

- 🛡️ **Alta Disponibilidade Real:** Arquitetura ativa/ativa distribuída em múltiplas Zonas de Disponibilidade (Multi-AZ) sem ponto único de falha (_Single Point of Failure_).
- 🔒 **Segurança em Profundidade:** Defesa na borda com AWS WAF, isolamento em sub-redes privadas e comunicação de dados via AWS PrivateLink.
- 📈 **Escalabilidade Elástica:** Capacidade de escalar de poucas tarefas a dezenas de instâncias automaticamente em resposta à demanda da rede social.
- 📊 **Observabilidade Completa:** Rastreabilidade e monitoramento em tempo real com métricas e logs centralizados.
- 💰 **Eficiência de Custos:** Modelo serverless _pay-as-you-go_, onde os recursos computacionais são consumidos e cobrados estritamente pelo uso real.
