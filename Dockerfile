FROM node:20-alpine

# Устанавливаем системные зависимости для Prisma и SQLite
RUN apk add --no-cache openssl postgresql-client sqlite

WORKDIR /app

# Копируем зависимости
COPY package*.json ./
RUN npm install --legacy-peer-deps

# Копируем весь проект
COPY . .

# Генерируем клиент Prisma
RUN npx prisma generate

# Собираем фронтенд (на всякий случай, если захотим запустить production)
RUN npm run build

# Устанавливаем tsx глобально для запуска server.ts
RUN npm install -g tsx

# Открываем порты
EXPOSE 2804 3001
