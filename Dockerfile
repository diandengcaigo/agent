FROM node:22-alpine

RUN apk add --no-cache python3 make g++ curl

WORKDIR /app

# Enable pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Dependencies first (layer caching)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

# Source
COPY src/ src/
COPY next.config.ts tsconfig.json postcss.config.mjs components.json ./

# Build
RUN pnpm build

ENV NODE_ENV=production
ENV PORT=3000
ENV AGENTHUB_DATA_DIR=/app/.agenthub-data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s \
  CMD curl -f http://localhost:3000 || exit 1

CMD ["pnpm", "start"]
