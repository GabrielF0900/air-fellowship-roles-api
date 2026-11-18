# Rolês API

API REST do desafio técnico **AI/R Fellowship — Fase 1**, com entrega prevista para **24/11/2026, às 17h**. O objetivo é construir um catálogo de locais naturais e urbanos com informações úteis para quem busca passeios e experiências ao ar livre.

## Produto

O Rolês reúne locais com pegada de natureza, incluindo ambientes naturais e urbanos: trilhas, praias, cachoeiras, parques, praças, mirantes e jardins botânicos. A API será desenvolvida incrementalmente conforme as regras do desafio.

## Tecnologias

- **Node.js 22 LTS:** ambiente de execução; a versão usada neste projeto está fixada em `.nvmrc`.
- **TypeScript:** tipos estáticos e compilação para JavaScript.
- **Express:** aplicação e rotas HTTP.
- **MongoDB:** persistência planejada para o catálogo.
- **Zod:** validação de dados planejada para os endpoints.
- **dotenv:** carregamento de variáveis de ambiente.
- **Swagger UI Express:** suporte planejado para documentação da API.
- **ESLint, typescript-eslint e Prettier:** análise estática e formatação.

## Arquitetura

A aplicação segue uma arquitetura **monolítica modular em camadas**. Cada módulo mantém suas responsabilidades separadas:

- **Presentation:** interface HTTP, rotas, controllers e validação de entrada.
- **Application:** casos de uso e coordenação das operações.
- **Domain:** conceitos centrais e regras de negócio.
- **Infrastructure:** acesso a dados e integrações externas.

A separação facilita a manutenção, permite testar cada responsabilidade de forma isolada e mantém a evolução do backend organizada sem distribuir o sistema em serviços independentes.

## Requisitos funcionais do desafio

RN-01 é obrigatória. As demais regras são opcionais e devem ser consideradas na ordem definida pela AI/R.

| Regra | Descrição                  | Prioridade  |
| ----- | -------------------------- | ----------- |
| RN-01 | Cadastro de locais         | Obrigatória |
| RN-02 | Leitura pública            | Opcional    |
| RN-03 | Verificação de duplicidade | Opcional    |
| RN-04 | Edição de locais           | Opcional    |
| RN-05 | Limite de edição           | Opcional    |
| RN-06 | Exclusão de locais         | Opcional    |
| RN-07 | Previsão meteorológica     | Opcional    |

## Proposta futura de escalabilidade AWS

Uma evolução possível é executar a API em contêineres no **Amazon ECS com AWS Fargate**, distribuir o tráfego com **Application Load Balancer**, acompanhar logs e métricas no **Amazon CloudWatch** e armazenar segredos no **AWS Secrets Manager**. O banco pode permanecer no **MongoDB Atlas**, compatível com o desafio.

**A arquitetura AWS é uma proposta futura. Não faz parte da infraestrutura implementada ou exigida nesta etapa.**

## Como executar

### Pré-requisitos

- Node.js 22 LTS e npm.
- MongoDB é necessário quando a persistência for implementada; a rota de saúde atual não depende dele.

### Instalação e configuração

```bash
npm ci
```

Copie `.env.example` para `.env` e ajuste os valores para seu ambiente. O `.env` é ignorado pelo Git.

### Desenvolvimento

```bash
npm run dev
```

O servidor usa `PORT=3000` como padrão. Consulte `GET http://localhost:3000/health` para verificar a disponibilidade HTTP.

### Compilação e execução

```bash
npm run build
npm start
```

### Qualidade e tipos

```bash
npm run typecheck
npm run lint
npm run format:check
```

Para formatar os arquivos suportados pelo Prettier:

```bash
npm run format
```

## Estado do projeto

Implementados nesta etapa: estrutura inicial em camadas, inicialização do servidor Express e endpoint HTTP `GET /health`. **RN-01 a RN-07 ainda não foram implementadas.** MongoDB, Open-Meteo e documentação de endpoints também não estão integrados.

## Documentação do desafio

O levantamento de requisitos fornecido está em [`Levantamento_De_Requisitos_AIR.pdf`](./Levantamento_De_Requisitos_AIR.pdf).
