# Vazhikaatti | Wayfinder: one image, one port.
# Stage 1 builds all 20 Angular apps (Nx + Native Federation); stage 2 runs the Node server,
# which serves the API, the SSR shell and every microfrontend on port 3000.

# ---------- 1. build ----------
FROM node:22-slim AS build
WORKDIR /app
ENV NX_DAEMON=false NX_NO_CLOUD=true NX_SKIP_NX_CACHE=true CI=true
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY nx.json tsconfig.base.json ./
COPY tools ./tools
COPY libs ./libs
COPY apps ./apps
RUN npx nx run-many -t build --parallel=3 && node tools/collect-dist.mjs

# ---------- 2. run ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY server ./server
COPY libs/assets/public/data ./libs/assets/public/data
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s CMD ["node", "-e", "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server/server.js"]
