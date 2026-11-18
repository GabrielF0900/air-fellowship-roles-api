# Rolês API

API REST do desafio técnico **AI/R Fellowship — Fase 1**, com entrega prevista para **24/11/2026, às 17h**. O objetivo é construir um catálogo de locais com pegada de natureza, abrangendo ambientes naturais e urbanos.

## Produto

O Rolês reúne lugares como trilhas, cachoeiras, praias, parques, praças, mirantes e jardins botânicos. O backend será desenvolvido por etapas, seguindo o levantamento de requisitos fornecido pela AI/R.

## Tecnologias

- **Node.js 22 LTS:** runtime fixado em `.nvmrc` e utilizado na CI.
- **TypeScript 5.9:** tipos estáticos e compilação para JavaScript.
- **Express 5:** aplicação HTTP e rotas.
- **MongoDB:** banco de documentos planejado para persistência futura.
- **Zod:** validação de dados planejada para os endpoints.
- **dotenv:** leitura de variáveis de ambiente.
- **Swagger UI Express / OpenAPI:** dependências previstas para documentar a API; a especificação e a interface ainda estão pendentes.
- **ESLint, typescript-eslint e Prettier:** análise estática e formatação.
- **Node.js Test Runner e tsx:** testes automatizados em TypeScript sem framework adicional.

## Arquitetura

A API é um **monólito modular organizado em camadas**. Os módulos isolam áreas do produto e separam responsabilidades:

- **Presentation:** rotas HTTP, controllers e validação de entrada.
- **Application:** casos de uso e coordenação das operações.
- **Domain:** conceitos centrais e regras de negócio.
- **Infrastructure:** persistência e integrações externas.

Essa organização mantém o sistema simples de executar como uma aplicação e facilita manutenção, testes isolados e evolução de cada módulo.

## Requisitos funcionais

RN-01 é obrigatória. RN-02 a RN-07 são opcionais e devem ser consideradas na ordem definida pela AI/R. Todas permanecem pendentes de implementação.

| Regra | Descrição                  | Prioridade  | Estado   |
| ----- | -------------------------- | ----------- | -------- |
| RN-01 | Cadastro de locais         | Obrigatória | Pendente |
| RN-02 | Leitura pública            | Opcional    | Pendente |
| RN-03 | Verificação de duplicidade | Opcional    | Pendente |
| RN-04 | Edição de locais           | Opcional    | Pendente |
| RN-05 | Limite de edição           | Opcional    | Pendente |
| RN-06 | Exclusão de locais         | Opcional    | Pendente |
| RN-07 | Previsão meteorológica     | Opcional    | Pendente |

## Configuração local

### Pré-requisitos

- Node.js 22 LTS (versão `.nvmrc`) e npm.
- MongoDB local ou gerenciado será necessário quando a persistência for implementada. A rota `/health` não se conecta ao banco.

### Instalar dependências

```bash
npm ci
```

### Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste os valores do seu ambiente. No PowerShell:

```powershell
Copy-Item .env.example .env
```

O `.env` é ignorado pelo Git. Para funcionalidades futuras, `MONGODB_URI` deve apontar para uma instância MongoDB local ou para um cluster gerenciado, por exemplo MongoDB Atlas. Não é necessário iniciar o banco para executar ou testar `/health`.

## Scripts npm

| Comando                | Uso                                                       |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Inicia o servidor de desenvolvimento com recarga via tsx. |
| `npm run build`        | Compila TypeScript para `dist/`.                          |
| `npm start`            | Inicia o servidor compilado.                              |
| `npm run typecheck`    | Verifica tipos sem gerar arquivos.                        |
| `npm run lint`         | Executa ESLint.                                           |
| `npm run format`       | Formata os arquivos compatíveis.                          |
| `npm run format:check` | Verifica a formatação.                                    |
| `npm test`             | Executa os testes com o Node.js Test Runner via tsx.      |

## Rota de saúde

Inicie o servidor com `npm run dev` e consulte `GET http://localhost:3000/health` (ou a porta definida em `PORT`). A resposta HTTP 200 é:

```json
{
  "status": "ok",
  "service": "roles-api"
}
```

Esse endpoint indica somente que o servidor HTTP está respondendo; ele não afirma que o MongoDB está conectado.

## Qualidade local e Integração Contínua

Execute as mesmas verificações principais do pipeline:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build
npm test
```

O workflow **CI — Backend Validation**, em `.github/workflows/ci.yml`, roda em pushes para `main` e `feat/estrutura-base-backend`, e em Pull Requests direcionados a `main`. Em `ubuntu-latest`, configura Node.js 22.22.0, instala com `npm ci` e executa os cinco comandos acima. A CI não usa MongoDB, segredos de produção ou infraestrutura AWS.

## Branches e commits

Use `main` como referência estável e `feat/estrutura-base-backend` para o trabalho desta etapa. Integre alterações por Pull Request direcionado a `main`; não faça push forçado. Commits seguem Conventional Commits, com descrições em português, por exemplo: `fix(config): alinha tipagens do Node.js`.

## Documentação da API

Swagger UI Express está instalado, mas os documentos OpenAPI e a interface Swagger ainda não foram criados. O documento de requisitos fornecido está em [`Levantamento_De_Requisitos_AIR.pdf`](./Levantamento_De_Requisitos_AIR.pdf).

## Proposta futura de escalabilidade AWS

Uma possível evolução é executar a API em **Amazon ECS com AWS Fargate**, distribuir o tráfego por **Application Load Balancer**, acompanhar métricas e logs no **Amazon CloudWatch**, armazenar segredos no **AWS Secrets Manager** e utilizar **MongoDB Atlas** como banco compatível com o desafio.

**ECS/Fargate, ALB, CloudWatch, Secrets Manager e MongoDB Atlas não foram provisionados. A arquitetura AWS é apenas uma proposta futura e não constitui requisito de deploy desta fase.**

## Estado atual

Implementados: estrutura inicial em camadas, servidor Express e `GET /health`, com teste automatizado. A documentação OpenAPI ainda está pendente. **RN-01 a RN-07 continuam pendentes; nenhuma regra de negócio do catálogo foi implementada.**
