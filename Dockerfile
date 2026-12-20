# syntax=docker/dockerfile:1

FROM node:24-alpine AS build

WORKDIR /app

ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build-only


FROM nginx:1.29-alpine AS runtime

LABEL org.opencontainers.image.title="Life Four Cut" \
      org.opencontainers.image.description="A local-first 6-inch double bookmark photo collage tool for Xiaomi Mi Home Photo Printer" \
      org.opencontainers.image.source="https://github.com/HanQ2333/easy-collage" \
      org.opencontainers.image.licenses="Apache-2.0"

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
