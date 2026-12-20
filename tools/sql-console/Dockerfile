# Build from the repository root with the adjacent allowlist.
FROM node:24-alpine
RUN npm install -g pnpm@12.26.0 && mkdir /state && chown node:node /state
WORKDIR /srv/tools/sql-console
COPY tools/sql-console/package.json tools/sql-console/pnpm-lock.yaml tools/sql-console/pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts
COPY tools/sql-console/*.mjs ./
COPY tools/sql-console/public ./public
COPY scripts/three-minute-games.sql /srv/scripts/
ENV NODE_ENV=production CONSOLE_STATE=/state PORT=8787 BIND=0.0.0.0
USER node
EXPOSE 8787
CMD ["node","server.mjs"]
