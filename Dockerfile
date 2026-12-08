# One image serves both the API and the built React app, so the browser talks
# to a single origin (simpler cookies, no CORS, and server-sent events just work).

# ---- 1. Install all dependencies -------------------------------------------
FROM node:22-alpine AS deps
# Prisma's query engine needs OpenSSL on Alpine.
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --ignore-scripts

# ---- 2. Build web + api ----------------------------------------------------
FROM deps AS build
WORKDIR /app
COPY . .
RUN npx prisma generate --schema apps/api/prisma/schema.prisma \
 && npm run build -w apps/web \
 && npm run build -w apps/api

# ---- 3. Production dependencies for the API only ---------------------------
FROM node:22-alpine AS prod-deps
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/api/prisma apps/api/prisma
RUN npm ci --omit=dev --ignore-scripts --workspace apps/api \
 && npx prisma generate --schema apps/api/prisma/schema.prisma

# ---- 4. Runtime ------------------------------------------------------------
FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/apps/api/openapi.yaml ./apps/api/openapi.yaml
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/web/dist ./apps/web/dist
ENV WEB_DIST_DIR=/app/apps/web/dist
ENV PORT=4000
WORKDIR /app/apps/api
# Never run as root inside the container.
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://localhost:${PORT}/api/health || exit 1
# Apply any pending database migrations, then start the server.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]