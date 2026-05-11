FROM node:18.20-alpine3.19

WORKDIR /app
COPY package*.json ./
RUN npm install --production

# Теперь копируем исходный код
COPY server/ ./server/
COPY pages/ ./pages/
COPY scripts/ ./scripts/
COPY css/ ./css/

RUN mkdir -p logs

# Документируем порт
# проброс делается в docker-compose
EXPOSE 3000

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && chown -R appuser:appgroup /app
USER appuser

# Команда запуска
CMD ["node", "server/server.js"]
