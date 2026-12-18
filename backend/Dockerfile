FROM node:22-bookworm-slim

ENV NODE_ENV=production

WORKDIR /app

# Shared dependencies (ioredis is used by shared/redis)
COPY package*.json ./
RUN npm ci --omit=dev

# Dependencies for each service
COPY gateway/package*.json ./gateway/
RUN cd gateway && npm ci --omit=dev

COPY services/auth/package*.json ./services/auth/
RUN cd services/auth && npm ci --omit=dev

COPY services/chat/package*.json ./services/chat/
RUN cd services/chat && npm ci --omit=dev

COPY services/agent/package*.json ./services/agent/
RUN cd services/agent && npm ci --omit=dev

COPY services/payment/package*.json ./services/payment/
RUN cd services/payment && npm ci --omit=dev

# Source code
COPY gateway ./gateway
COPY services ./services
COPY shared ./shared
COPY server.js ./server.js

EXPOSE 8000

CMD ["node", "server.js"]
