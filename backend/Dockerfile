FROM node:26.15.1-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm sh -c 'for attempt in 1 2 3 4 5 6; do npm ci --prefer-offline --loglevel=http --maxsockets=2 --fetch-retries=2 --fetch-timeout=60000 && exit 0; echo "npm ci attempt $attempt failed; retrying"; sleep 3; done; exit 1'
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
COPY tests/fixtures/ids.ts ./tests/fixtures/ids.ts
RUN DATABASE_URL=postgresql://education:placeholder@localhost:5432/online_education npm run prisma:generate && npm run build

FROM node:26.15.1-bookworm-slim AS ffprobe
RUN npm install --prefix /ffprobe --no-save --ignore-scripts --registry=https://registry.npmmirror.com @ffprobe-installer/linux-x64@5.2.0

FROM node:26.15.1-bookworm-slim
ENV NODE_ENV=production PORT=3000 UPLOAD_ROOT=/srv/uploadFiles
WORKDIR /app
COPY --from=ffprobe /ffprobe/node_modules/@ffprobe-installer/linux-x64/ffprobe /usr/local/bin/ffprobe
RUN chmod +x /usr/local/bin/ffprobe
COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
RUN mkdir -p /srv/uploadFiles && chown node:node /srv/uploadFiles
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:3000/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/src/main.js"]
