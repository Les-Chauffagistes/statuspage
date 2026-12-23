FROM node:22-alpine AS build
WORKDIR /app

# prisma.config.ts lit DATABASE_URL ; aucune connexion n'est faite au build.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

COPY package*.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
COPY . .

RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache openssl libssl3 curl

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static     ./.next/static
COPY --from=build /app/public           ./public
COPY --from=build /app/src/generated    ./src/generated
COPY --from=build /app/prisma           ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/node_modules     ./node_modules

COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:"${PORT:-3000}"/api/health || exit 1

ENTRYPOINT ["sh", "docker-entrypoint.sh"]
