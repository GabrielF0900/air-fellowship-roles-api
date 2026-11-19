# Rolês API

API REST do desafio técnico **AI/R Fellowship — Fase 1**, com entrega prevista para **24/11/2026, às 17h**. O objetivo é construir um catálogo de locais com pegada de natureza, abrangendo ambientes naturais e urbanos, com documentação OpenAPI, persistência geoespacial e integração meteorológica.

---

## Sumário

- [Visão do Produto](#visão-do-produto)
- [Tecnologias](#tecnologias)
- [Arquitetura e Princípios](#arquitetura-e-princípios)
- [Regras de Negócio e Funcionalidades (RN-01 a RN-07)](#regras-de-negócio-e-funcionalidades-rn-01-a-rn-07)
  - [RN-01 — Cadastro de Locais](#rn-01--cadastro-de-locais)
  - [RN-02 — Leitura Pública](#rn-02--leitura-pública)
  - [RN-03 — Verificação de Duplicidade](#rn-03--verificação-de-duplicidade)
  - [RN-04 — Edição de Locais](#rn-04--edição-de-locais)
  - [RN-05 — Limite Diário de Edição](#rn-05--limite-diário-de-edição)
  - [RN-06 — Exclusão de Locais](#rn-06--exclusão-de-locais)
  - [RN-07 — Previsão Meteorológica e Cache](#rn-07--previsão-meteorológica-e-cache)
- [Documentação OpenAPI / Swagger UI](#documentação-openapi--swagger-ui)
- [Configuração Local (Sem Docker Obrigatório)](#configuração-local-sem-docker-obrigatório)
- [Scripts npm](#scripts-npm)
- [Guia Rápido com cURL (Ciclo Completo)](#guia-rápido-com-curl-ciclo-completo)
- [Qualidade e Integração Contínua (CI)](#qualidade-e-integração-contínua-ci)
- [Proposta Futura de Arquitetura AWS](#proposta-futura-de-arquitetura-aws)

---

## Visão do Produto

O **Rolês** é um catálogo para quem quer sair de casa e se conectar com a natureza, reunindo desde cachoeiras e trilhas remotas até praças e parques urbanos. Ele representa a primeira etapa de uma futura rede social temática de rolês ao ar livre.

Todo o conteúdo é público nesta versão, entradas de usuários são validadas de forma estrita e determinística, e integrações externas respeitam termos de uso e atribuição.

---

## Tecnologias

- **Node.js 22 LTS:** runtime fixado em `.nvmrc` e na CI.
- **TypeScript 5.9:** tipagem estática rigorosa (`NodeNext` modules).
- **Express 5:** roteamento HTTP REST.
- **MongoDB + Driver Oficial:** persistência de documentos, consultas geoespaciais com operador `$geoWithin` / `$centerSphere` e índices `2dsphere` e TTL.
- **Zod:** validação e coerção de esquemas de entrada e variáveis de ambiente.
- **Swagger UI Express / OpenAPI 3.1:** documentação interativa dos contratos HTTP.
- **Open-Meteo Forecast API:** dados meteorológicos sob licença CC BY 4.0 sem necessidade de chaves de API.
- **Node.js Test Runner + tsx:** suíte de testes automatizados sem dependência de frameworks adicionais.
- **ESLint, typescript-eslint e Prettier:** padronização e qualidade de código.

---

## Arquitetura e Princípios

A API é estruturada como um **Monólito Modular em Camadas**, garantindo alta coesão, baixo acoplamento e independência de frameworks conforme os princípios de **Clean Code** e **SOLID**:

```text
src/
├── config/                  # Validação de variáveis de ambiente com Zod
│   └── env.ts
├── shared/                  # Utilitários compartilhados, erros e banco
│   ├── database/            # Conexão e cliente MongoDB singleton
│   ├── errors/              # Hierarquia tipada AppError (400, 404, 409, 422, 502)
│   └── middlewares/         # Middleware global de tratamento de erros
├── modules/
│   ├── places/              # Módulo do Catálogo de Locais
│   │   ├── domain/          # Entidades, tipos e regras de compatibilidade
│   │   ├── application/     # Casos de uso e portas de repositório (DIP)
│   │   ├── infrastructure/  # Repositório MongoDB com consultas geoespaciais
│   │   └── presentation/    # Controladores, esquemas Zod e rotas HTTP
│   └── weather/             # Módulo Meteorológico
│       ├── domain/          # Modelagem de dados da previsão
│       ├── application/     # Caso de uso e portas de serviço e cache (DIP)
│       ├── infrastructure/  # Cliente Open-Meteo e repositório de cache com TTL
│       └── presentation/    # Controlador de clima
├── docs/                    # Especificação completa OpenAPI 3.1
│   └── openapi.ts
├── app.ts                   # Configuração e inicialização dos middlewares do Express
└── server.ts                # Inicialização do servidor HTTP e graceful shutdown
```

### Aplicação dos Princípios SOLID

- **SRP (Single Responsibility Principle):** Cada caso de uso (`CreatePlaceUseCase`, `UpdatePlaceUseCase`, etc.) possui uma responsabilidade única. Repositórios lidam estritamente com persistência. Controladores apenas intermediam HTTP e casos de uso.
- **OCP (Open/Closed Principle):** Módulos e esquemas são abertos para extensão (ex.: inclusão de novas categorias ou novos adaptadores de clima) sem modificação do núcleo do domínio.
- **LSP (Liskov Substitution Principle):** Os repositórios e serviços implementam estritamente as interfaces (`PlaceRepository`, `WeatherService`, `WeatherCacheRepository`), podendo ser substituídos por implementações em memória para testes com total fidelidade.
- **ISP (Interface Segregation Principle):** Interfaces pequenas, focadas e sem métodos supérfluos (`WeatherService`, `WeatherCacheRepository`, `PlaceRepository`).
- **DIP (Dependency Inversion Principle):** Casos de uso dependem de abstrações (interfaces/portas) injetadas via construtor, nunca diretamente do driver do MongoDB ou de chamadas HTTP concretas.

---

## Regras de Negócio e Funcionalidades (RN-01 a RN-07)

Todas as regras de negócio especificadas no levantamento oficial da AI/R estão **100% implementadas e validadas por testes automatizados**:

| Regra     | Descrição                                                              | Prioridade         | Estado           |
| --------- | ---------------------------------------------------------------------- | ------------------ | ---------------- |
| **RN-01** | Cadastro de locais com categoria, ambiente e coordenadas GeoJSON       | Obrigatória (P0)   | **Implementada** |
| **RN-02** | Leitura pública (listagem paginada, filtros e detalhe por ID)          | Opcional (P1 - 1º) | **Implementada** |
| **RN-03** | Prevenção determinística de duplicidade (raio 100 m e nome semelhante) | Opcional (P1 - 2º) | **Implementada** |
| **RN-04** | Edição de locais com validação e identificador imutável                | Opcional (P1 - 3º) | **Implementada** |
| **RN-05** | Limite de no máximo 1 edição por local por dia (UTC)                   | Opcional (P1 - 4º) | **Implementada** |
| **RN-06** | Exclusão física (_hard delete_) de locais                              | Opcional (P1 - 5º) | **Implementada** |
| **RN-07** | Previsão do tempo Open-Meteo, atribuição CC BY 4.0 e cache com TTL     | Opcional (P1 - 6º) | **Implementada** |

---

### RN-01 — Cadastro de Locais

- **Campos obrigatórios:** `name` (3 a 100 caracteres), `category`, `environment`, `lat` (-90 a 90), `lon` (-180 a 180) e `shortDescription` (10 a 500 caracteres, aceitando também `description`).
- **Compatibilidade Categoria ↔ Ambiente:**
  - `nature` apenas: `trail` (Trilha), `waterfall` (Cachoeira), `peak` (Pico), `camp_site` (Camping).
  - `nature` ou `urban`: `viewpoint` (Mirante), `beach` (Praia), `nature_reserve` (Reserva), `lake` (Lago/Lagoa).
  - `urban` apenas: `park` (Parque), `botanical_garden` (Jardim Botânico).
- **Persistência Geoespacial:** Coordenadas armazenadas no formato GeoJSON `Point` com ordem obrigatória `[longitude, latitude]` e índice `2dsphere` na coleção `places`.
- **Disponibilidade imediata:** O local recebe um identificador único (`id` / `_id`) e fica ativo imediatamente, sem moderação.

### RN-02 — Leitura Pública

- `GET /places`: Listagem pública paginada com parâmetros `page` (default 1) e `limit` (default 20, máximo 100), com filtros opcionais por `category` e `environment`.
- `GET /places/:id`: Consulta individual de ficha do local. Retorna HTTP 404 se não encontrado.

### RN-03 — Verificação de Duplicidade

O cadastro é rejeitado com **HTTP 409 Conflict** caso já exista um local da **mesma categoria**, a uma distância de até **100 metros** (`DUPLICATE_RADIUS_METERS`) e com **nome semelhante**.

#### Critério de Nome Semelhante (Documentado e Determinístico)

1. **Normalização:** Conversão para minúsculas, remoção de diacríticos e acentos via `normalize("NFD")`, remoção de pontuações e símbolos, e colapso de espaços extras.
2. **Contenção Direta:** Retorna duplicata se um dos nomes normalizados for idêntico ou contiver o outro como substring.
3. **Distância de Edição Levenshtein:** Retorna duplicata se a distância de Levenshtein for $\le 35\%$ do tamanho da maior string (tolerância a pequenas variações e erros de digitação).
4. **Sobreposição de Tokens (Palavras Significativas):**
   - São filtradas _stop words_ comuns da língua portuguesa (`de`, `da`, `do`, `das`, `dos`, `e`, `em`, `no`, `na`, `nos`, `nas`, `o`, `a`, `os`, `as`).
   - Se os termos restantes de um dos nomes formarem um subconjunto dos termos do outro (com $\ge 2$ palavras), é considerado duplicata (exemplo: _"Parque Municipal da Cidade"_ vs _"Parque da Cidade"_).
   - Se o coeficiente de similaridade de Jaccard entre os conjuntos de palavras for $\ge 0.5$, é considerado duplicata.

### RN-04 — Edição de Locais

- `PATCH /places/:id`: Permite alterar os campos permitidos (`name`, `shortDescription`, `category`, `environment`, `lat`, `lon`), respeitando todas as regras de validação e compatibilidade da RN-01.
- O identificador do local (`id`) é estritamente **imutável**.

### RN-05 — Limite Diário de Edição

- Cada local pode ser editado no máximo **1 vez por dia**. Tentativas subsequentes no mesmo dia são rejeitadas com **HTTP 400 Bad Request**.
- **Fuso horário e critério documentado:** Utiliza-se **UTC** (`YYYY-MM-DD` obtido a partir de `toISOString().slice(0, 10)`). Caso `lastEditedAt` do local possua a mesma data UTC do dia corrente, a edição adicional é recusada.

### RN-06 — Exclusão de Locais

- `DELETE /places/:id`: Remove fisicamente o documento do banco de dados (_hard delete_), retornando **HTTP 204 No Content**. Consultas posteriores ao identificador retornam HTTP 404.

### RN-07 — Previsão Meteorológica e Cache

- `GET /places/:id/weather`: Consulta a previsão do tempo para as coordenadas do local informado.
- **Campos fornecidos:** temperatura (°C), precipitação (mm), horário de nascer e pôr do sol.
- **Atribuição:** Inclui crédito obrigatório conforme licença: `"Weather data from Open-Meteo (CC BY 4.0) — https://open-meteo.com/"`.
- **Tratamento de Falhas:** Falhas de rede, limites de requisição (HTTP 429) ou erros internos do provedor (HTTP 5xx) são tratados e respondidos com **HTTP 502 Bad Gateway**, sem expor detalhes internos.
- **Cache Otimizado:** Armazena resultados na coleção `weather_cache` utilizando chave de coordenadas arredondadas a **2 casas decimais** (`{lat.toFixed(2)}_{lon.toFixed(2)}`), com expiração automática via índice TTL de **1 hora** (`WEATHER_CACHE_TTL_SECONDS=3600`).

---

## Documentação OpenAPI / Swagger UI

A documentação interativa completa dos contratos REST está disponível em:

- **Swagger UI:** `http://localhost:3000/api/docs`
- **JSON OpenAPI 3.1:** `http://localhost:3000/api/docs/json`

---

## Configuração Local (Sem Docker Obrigatório)

A aplicação foi projetada para execução **direta na máquina** ou com serviço de banco gerenciado, sem necessidade de containers.

### Pré-requisitos

1. **Node.js 22 LTS** (versão em `.nvmrc`) e **npm**.
2. **MongoDB** rodando localmente (porta padrão `27017`) ou uma instância gerenciada gratuita (ex.: [MongoDB Atlas](https://www.mongodb.com/atlas)).

### 1. Instalação de dependências

```bash
npm ci
```

### 2. Variáveis de ambiente

Copie o modelo de ambiente `.env.example` para `.env`:

```bash
# Linux / macOS
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Conteúdo de `.env.example`:

```dotenv
PORT=3000
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=roles
OPEN_METEO_BASE_URL=https://api.open-meteo.com/v1
WEATHER_CACHE_TTL_SECONDS=3600
DUPLICATE_RADIUS_METERS=100
```

> **Nota:** Caso utilize MongoDB Atlas, basta preencher `MONGODB_URI` com a URI de conexão (ex.: `mongodb+srv://usuario:senha@cluster.mongodb.net`).

### Opção com Docker Compose (Opcional)

Se preferir rodar o MongoDB localmente em container:

```bash
# Inicia apenas o MongoDB em segundo plano
docker compose up -d mongodb

# Ou inicia o MongoDB e a API juntos em containers
docker compose up -d
```

---

## Scripts npm

| Comando                | Descrição                                                                      |
| ---------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`          | Inicia o servidor em modo de desenvolvimento com hot-reload via tsx.           |
| `npm run seed`         | Popula o banco com locais de demonstração (trilhas, parques, praias, etc.).    |
| `npm run build`        | Compila o código TypeScript para `dist/`.                                      |
| `npm start`            | Inicia o servidor em produção a partir do `dist/server.js`.                    |
| `npm run typecheck`    | Executa a verificação rigorosa de tipos TypeScript sem gerar saída.            |
| `npm run lint`         | Executa o ESLint em todo o projeto.                                            |
| `npm run format`       | Corrige a formatação de todos os arquivos compatíveis via Prettier.            |
| `npm run format:check` | Verifica a conformidade de formatação com o Prettier.                          |
| `npm test`             | Executa toda a suíte de testes automatizados com o Node.js Test Runner nativo. |

---

## Guia Rápido com cURL (Ciclo Completo)

Inicie o servidor (`npm run dev`) e teste o fluxo completo do produto:

### 1. Health Check

```bash
curl -X GET http://localhost:3000/health
```

### 2. Cadastrar Local (RN-01)

```bash
curl -X POST http://localhost:3000/places \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque do Ibirapuera",
    "shortDescription": "Parque urbano arborizado com pistas de caminhada, lagos e áreas de lazer.",
    "category": "park",
    "environment": "urban",
    "lat": -23.5874,
    "lon": -46.6576
  }'
```

### 3. Tentar Cadastrar Duplicata Próxima (RN-03)

```bash
curl -X POST http://localhost:3000/places \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque Ibirapuera",
    "shortDescription": "Outra descrição do mesmo parque.",
    "category": "park",
    "environment": "urban",
    "lat": -23.5877,
    "lon": -46.6576
  }'
```

_Retorna HTTP 409 Conflict._

### 4. Listar Locais com Filtros e Paginação (RN-02)

```bash
curl -X GET "http://localhost:3000/places?category=park&environment=urban&page=1&limit=10"
```

### 5. Consultar Ficha do Local (RN-02)

_(Substitua `<ID>` pelo identificador gerado no cadastro)_

```bash
curl -X GET http://localhost:3000/places/<ID>
```

### 6. Editar Local (RN-04)

```bash
curl -X PATCH http://localhost:3000/places/<ID> \
  -H "Content-Type: application/json" \
  -d '{
    "shortDescription": "Parque urbano histórico com museus, ciclofaixa e áreas de lazer."
  }'
```

### 7. Tentar Segunda Edição no Mesmo Dia (RN-05)

```bash
curl -X PATCH http://localhost:3000/places/<ID> \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Parque do Ibirapuera Central"
  }'
```

_Retorna HTTP 400 Bad Request com aviso de limite diário._

### 8. Obter Previsão Meteorológica (RN-07)

```bash
curl -X GET http://localhost:3000/places/<ID>/weather
```

### 9. Excluir Local (RN-06)

```bash
curl -X DELETE http://localhost:3000/places/<ID>
```

_Retorna HTTP 204 No Content._

---

## Qualidade e Integração Contínua (CI)

O workflow do GitHub Actions (`.github/workflows/ci.yml`) valida automaticamente cada push e pull request direcionados à `main`:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run format:check`
4. `npm run build`
5. `npm test`

A suíte de testes automatizados cobre:

- O endpoint `/health` sem dependência de banco de dados;
- Validações de integridade do modelo e compatibilidade de categoria/ambiente (RN-01);
- Paginação, filtros e busca por ID (RN-02);
- Prevenção determinística de duplicidade geoespacial e de nome (RN-03);
- Edição permitida e imutabilidade do ID (RN-04);
- Limitação temporal de edições por dia UTC (RN-05);
- Exclusão física e idempotência (RN-06);
- Previsão do tempo, cache com coordenadas arredondadas e tratamento de erros do provedor (RN-07);
- Contratos REST e documentação OpenAPI via integração HTTP.

---

## Proposta Futura de Arquitetura AWS

_(Item de planejamento para evolução e capacidade técnica, não exigido nem provisionado no MVP atual)_

Para evolução em produção em larga escala com alta disponibilidade:

- **DNS e Certificados:** Amazon Route 53 + AWS Certificate Manager (ACM).
- **Balanceamento de Carga:** Application Load Balancer (ALB) com terminação TLS.
- **Computação Serveless:** Amazon ECS com instâncias gerenciadas AWS Fargate (autoscaling horizontal).
- **Segredos:** AWS Secrets Manager para credenciais do MongoDB e parâmetros sensíveis.
- **Banco de Dados:** MongoDB Atlas (Multi-AZ) gerenciado na AWS.
- **Monitoramento:** Amazon CloudWatch para agregação de logs, métricas de latência e alarmes de saturação.
