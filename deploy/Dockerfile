FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
COPY assets ./assets
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @mementos/web build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && useradd --system --create-home --uid 10001 mementos
COPY --from=build /app /app
RUN mkdir -p /data/uploads && chown -R mementos:mementos /data
USER mementos
ENV HOST=0.0.0.0
ENV PORT=8787
ENV MEMENTOS_DB=/data/mementos.db
ENV MEMENTOS_UPLOADS=/data/uploads
EXPOSE 8787
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:8787/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["pnpm", "--filter", "@mementos/server", "start"]
