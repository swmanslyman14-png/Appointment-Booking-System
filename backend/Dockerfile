# Debian slim provides OpenSSL for Prisma.
FROM node:22-bookworm-slim

# Prisma's query engine needs OpenSSL; curl is not needed (healthcheck uses node).
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
# `npm ci` when a lock file is committed (reproducible), otherwise `npm install`.
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY prisma ./prisma
COPY prisma.config.js ./prisma.config.js
RUN npx prisma generate

COPY src ./src
COPY certs/prod-ca-2021.crt ./certs/prod-ca-2021.crt
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh

ENV NODE_ENV=production
EXPOSE 5000
RUN chown -R node:node /app
USER node
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
