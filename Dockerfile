FROM node:20-alpine

# Install system dependencies for Prisma and SQLite/Postgres
RUN apk add --no-cache openssl postgresql-client sqlite

WORKDIR /app

# Copy dependencies
COPY package*.json ./
RUN npm install --legacy-peer-deps

# Copy project files
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build frontend (optional for dev, useful for prod image)
RUN npm run build

# Install tsx globally for running server.ts
RUN npm install -g tsx

# Expose ports (Backend: 3101, Frontend: 3001)
EXPOSE 3101 3001
