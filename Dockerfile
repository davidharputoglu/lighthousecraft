# syntax=docker/dockerfile:1

# ---- Étape 1 : construction de l'interface et du serveur ----
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Electron n'est pas utile dans l'image Docker (interface web seulement).
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
COPY desktop/package.json desktop/
RUN npm ci

COPY server ./server
COPY web ./web
RUN npm run build

# ---- Étape 2 : image d'exécution ----
FROM node:22-bookworm-slim AS runtime

LABEL org.opencontainers.image.title="Atelier Minecraft" \
      org.opencontainers.image.version="0.1.0" \
      org.opencontainers.image.authors="David HARPUTOGLU (aidé par IA) <kasparof57@gmail.com>" \
      org.opencontainers.image.licenses="AGPL-3.0-only"

# tar + gzip : extraction du Java portable (Temurin) téléchargé par l'application.
# tini : PID 1 correct pour transmettre SIGTERM et récolter les processus zombies.
RUN apt-get update \
  && apt-get install -y --no-install-recommends tar gzip tini ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    MC_HOST=0.0.0.0 \
    MC_PORT=8787 \
    MC_DATA_DIR=/data

WORKDIR /app

COPY LICENSE NOTICE ./

# Dépendances de production du serveur uniquement (express).
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
COPY desktop/package.json desktop/
RUN npm ci --omit=dev --workspace server --include-workspace-root=false \
  && npm cache clean --force

COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/web/dist ./web/dist

RUN mkdir -p /data && chown -R node:node /data
USER node

VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8787/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server/dist/index.js"]
