FROM node:22-alpine AS base

RUN apk add --no-cache python3 make g++ curl
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate

FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build

COPY . .
RUN pnpm build:server

FROM node:22-alpine AS runtime

RUN apk add --no-cache curl
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV AGENTHUB_DATA_DIR=/app/.agenthub-data

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

RUN mkdir -p /app/.agenthub-data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s CMD curl -f http://localhost:3000/api/platform || exit 1

CMD ["node", "server.js"]
