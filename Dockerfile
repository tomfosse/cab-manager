FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY . .
RUN pnpm install --frozen-lockfile

FROM deps AS api
RUN DATABASE_URL=postgresql://build@localhost:5432/build pnpm turbo run build --filter=@cab/api...
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "pnpm --filter @cab/database migrate:deploy && node apps/api/dist/main.js"]

FROM deps AS web-build
ARG PUBLIC_URL
ENV EXPO_PUBLIC_API_URL=$PUBLIC_URL EXPO_PUBLIC_DEMO=1 EXPO_NO_TELEMETRY=1
RUN DATABASE_URL=postgresql://build@localhost:5432/build \
  pnpm turbo run build --filter=@cab/passenger^... --filter=@cab/driver^... --filter=@cab/admin^...
RUN cd apps/passenger && EXPO_BASE_URL=/client npx expo export --platform web --output-dir dist
RUN cd apps/driver && EXPO_BASE_URL=/cab npx expo export --platform web --output-dir dist
RUN cd apps/admin && EXPO_BASE_URL=/admin npx expo export --platform web --output-dir dist
RUN pnpm --filter @cab/showcase build

FROM nginx:1.27-alpine AS web
COPY docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/showcase/dist /usr/share/nginx/html
COPY --from=web-build /app/apps/passenger/dist /usr/share/nginx/html/client
COPY --from=web-build /app/apps/driver/dist /usr/share/nginx/html/cab
COPY --from=web-build /app/apps/admin/dist /usr/share/nginx/html/admin
