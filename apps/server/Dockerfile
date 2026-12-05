# syntax=docker/dockerfile:1.9
# SSW MCP server — multi-stage build on Node 22 LTS with distroless runtime.
# Build context: monorepo root (ssw-public/).

ARG NODE_VERSION=22
ARG PNPM_VERSION=10.33.0

############################################
# Stage 1: builder                         #
############################################
FROM node:${NODE_VERSION}-slim AS builder
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

WORKDIR /workspace

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY turbo.json biome.json ./
COPY packages/tsconfig ./packages/tsconfig
COPY packages/shared-types/package.json ./packages/shared-types/package.json
COPY packages/ui-bridge/package.json ./packages/ui-bridge/package.json
COPY apps/server/package.json ./apps/server/package.json
COPY ui/ssw-search/package.json ./ui/ssw-search/package.json
COPY ui/ssw-classify/package.json ./ui/ssw-classify/package.json
COPY ui/ssw-timeline/package.json ./ui/ssw-timeline/package.json
COPY ui/ssw-checklist/package.json ./ui/ssw-checklist/package.json
COPY ui/ssw-validate/package.json ./ui/ssw-validate/package.json
COPY ui/ssw-law-updates/package.json ./ui/ssw-law-updates/package.json
COPY ui/ssw-package/package.json ./ui/ssw-package/package.json
COPY ui/ssw-approval/package.json ./ui/ssw-approval/package.json

# Install everything needed for server + 8 UI builds.
# `...` includes transitive workspace deps (shared-types, ui-bridge).
RUN pnpm install --frozen-lockfile \
  --filter=@ssw/server... \
  --filter=@ssw/ui-ssw-search... \
  --filter=@ssw/ui-ssw-classify... \
  --filter=@ssw/ui-ssw-timeline... \
  --filter=@ssw/ui-ssw-checklist... \
  --filter=@ssw/ui-ssw-validate... \
  --filter=@ssw/ui-ssw-law-updates... \
  --filter=@ssw/ui-ssw-package... \
  --filter=@ssw/ui-ssw-approval...

COPY packages/shared-types ./packages/shared-types
COPY packages/ui-bridge ./packages/ui-bridge
# apps/server/assets holds the self-hosted icon PNGs served at
# /.well-known/icon-192.png and /.well-known/icon-512.png (icon-assets.ts);
# it ships as part of this directory copy.
COPY apps/server ./apps/server
COPY data ./data
COPY docs/screenshots ./docs/screenshots
COPY ui ./ui
# CSP postbuild hook runs scripts/compute-csp-hashes.mjs per UI.
COPY scripts ./scripts

# Build server + 8 UIs (fan-out + fan-in via turbo's graph). UIs
# depend on @ssw/shared-types and @ssw/ui-bridge, which turbo picks
# up via `build.dependsOn: ["^build"]`. Each UI's postbuild hook
# rewrites dist/mcp-app.html CSP to the hash-based Report-Only form
# per ADR-012 §Decision 4 adjacent work.
RUN pnpm exec turbo run build \
  --filter=@ssw/server \
  --filter=@ssw/ui-ssw-search \
  --filter=@ssw/ui-ssw-classify \
  --filter=@ssw/ui-ssw-timeline \
  --filter=@ssw/ui-ssw-checklist \
  --filter=@ssw/ui-ssw-validate \
  --filter=@ssw/ui-ssw-law-updates \
  --filter=@ssw/ui-ssw-package \
  --filter=@ssw/ui-ssw-approval

# Guard against accidentally shipping an old server dist through pnpm deploy.
# The production MCP transport must be stateless for Cloud Run multi-instance
# routing and Claude Web tool refreshes (no in-memory session dependency).
RUN grep -q "sessionIdGenerator: undefined" /workspace/apps/server/dist/index.js

# pnpm 10 default requires inject-workspace-packages=true. We use
# workspace:* without injection, so pass --legacy (equivalent to pnpm
# < 10 behaviour) to have pnpm resolve workspace deps into /app's
# node_modules by symlink-equivalent copy.
RUN pnpm deploy --legacy --filter=@ssw/server --prod /app

############################################
# Stage 2: runtime (distroless)            #
############################################
FROM gcr.io/distroless/nodejs22-debian12:nonroot AS runtime
ENV NODE_ENV=production
ENV PORT=8080
ENV UI_DIST_ROOT=/app/ui
ENV SSW_DATA_ROOT=/app/data
WORKDIR /app

COPY --from=builder --chown=nonroot:nonroot /app/node_modules ./node_modules
COPY --from=builder --chown=nonroot:nonroot /app/package.json ./package.json
# Copy the freshly built server dist directly from the workspace. `pnpm deploy`
# is still used for prod node_modules, but its package output must not be the
# source of truth for runtime JS because deploy packaging can lag behind the
# build artefact if dist is excluded/filtered.
COPY --from=builder --chown=nonroot:nonroot /workspace/apps/server/dist ./dist
COPY --from=builder --chown=nonroot:nonroot /workspace/apps/server/assets ./assets
COPY --from=builder --chown=nonroot:nonroot /workspace/data ./data
COPY --from=builder --chown=nonroot:nonroot /workspace/docs/screenshots ./docs/screenshots
# Ship the hardened single-file UI bundles so the server can serve
# ui://compass/<name>/1.0.0.html resources at runtime. UI_DIST_ROOT is
# read by [apps/server/src/ui-assets.ts](apps/server/src/ui-assets.ts).
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-search/dist ./ui/ssw-search/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-classify/dist ./ui/ssw-classify/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-timeline/dist ./ui/ssw-timeline/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-checklist/dist ./ui/ssw-checklist/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-validate/dist ./ui/ssw-validate/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-law-updates/dist ./ui/ssw-law-updates/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-package/dist ./ui/ssw-package/dist
COPY --from=builder --chown=nonroot:nonroot /workspace/ui/ssw-approval/dist ./ui/ssw-approval/dist

USER nonroot
EXPOSE 8080

# Cloud Run ignores HEALTHCHECK but it's useful for local docker run and
# future ECS/GKE deployments. Uses /health which returns {"status":"ok"}.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", \
    "require('http').get('http://localhost:8080/health', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"]

CMD ["dist/index.js"]
