FROM node:22-bookworm-slim

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --omit=dev --prefix backend

COPY backend ./backend
COPY frontend ./frontend
COPY database/database.sql ./database/database.sql
COPY database/postgres.sql ./database/postgres.sql

RUN mkdir -p /app/database && chown -R node:node /app
USER node

ENV HOST=0.0.0.0
ENV NODE_ENV=production

CMD ["node", "backend/server.js"]
