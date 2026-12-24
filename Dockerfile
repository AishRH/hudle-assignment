FROM node:24-slim AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM node:24-slim
WORKDIR /app
COPY api/package*.json ./
RUN npm ci
COPY api ./
RUN npm run build
COPY --from=web /web/dist ./web-dist
ENV NODE_ENV=production WEB_DIST=/app/web-dist PORT=3000
EXPOSE 3000
USER node
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/seed.js && exec node dist/server.js"]
