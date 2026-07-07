# ============================================================================
# POC-5 Dockerfile — Multi-stage build for AgentHub (Next.js standalone)
# ============================================================================

# ---------------------------------------------------------------------------
# Stage 1: deps — install production dependencies only
# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps

RUN apk add --no-cache curl

WORKDIR /app

# Enable pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy dependency manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install only production dependencies (faster, smaller layer)
RUN pnpm install --frozen-lockfile --prod

# ---------------------------------------------------------------------------
# Stage 2: build — install all deps & build the application
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build

RUN apk add --no-cache python3 make g++ curl

WORKDIR /app

# Enable pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy dependency manifests and install full deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build Next.js (produces .next/standalone + .next/static)
RUN pnpm build:server

# ---------------------------------------------------------------------------
# Stage 3: runner — minimal runtime image
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runner

RUN apk add --no-cache curl wget

WORKDIR /app

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy production node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy standalone server and static assets from build stage
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

# Copy public assets
COPY --from=build /app/public ./public

# Copy env example (user should mount their own .env or provide env vars)
COPY .env.example.v3 .env.example

# Copy scripts needed at runtime
COPY --from=build /app/scripts ./scripts

# Environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/console/health 2>&1 | grep -q '200 OK' || exit 1

# Switch to non-root user
USER nextjs

# Start the Next.js standalone server
CMD ["node", "server.js"]
