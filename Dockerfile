# syntax=docker/dockerfile:1

# ==============================================================================
# Stage 1: Build Frontend SPA (React + Vite)
# ==============================================================================
FROM node:22-bookworm-slim AS web-builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY public ./public
COPY src ./src

ARG VITE_API_BASE_URL=/api/v1
ARG VITE_BILLING_WHATSAPP=
ARG VITE_BILLING_EMAIL=billing@bizzlabcrm.com

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_BILLING_WHATSAPP=${VITE_BILLING_WHATSAPP}
ENV VITE_BILLING_EMAIL=${VITE_BILLING_EMAIL}

RUN npm run build

# ==============================================================================
# Stage 2: Build Backend API (Express + TypeScript + native argon2)
# ==============================================================================
FROM node:22-bookworm-slim AS server-builder

WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci

COPY server/tsconfig.json server/tsconfig.build.json ./
COPY server/src ./src
COPY server/scripts ./scripts

RUN npm run build && npm prune --omit=dev

# ==============================================================================
# Stage 3: Production Runner (Same-Origin Express serving Web dist/ + /api/v1)
# ==============================================================================
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV SERVE_WEB=true
ENV WEB_DIST_DIR=/app/dist

COPY --from=web-builder --chown=node:node /app/dist ./dist
COPY --from=server-builder --chown=node:node /app/server/package.json ./server/package.json
COPY --from=server-builder --chown=node:node /app/server/node_modules ./server/node_modules
COPY --from=server-builder --chown=node:node /app/server/dist ./server/dist
COPY --from=server-builder --chown=node:node /app/server/scripts ./server/scripts

USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/health/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/dist/server.js"]
