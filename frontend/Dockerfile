FROM node:26.15.1-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm sh -c 'for attempt in 1 2 3 4 5 6; do npm ci --prefer-offline --loglevel=http --maxsockets=2 --fetch-retries=2 --fetch-timeout=60000 && exit 0; echo "npm ci attempt $attempt failed; retrying"; sleep 3; done; exit 1'
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
