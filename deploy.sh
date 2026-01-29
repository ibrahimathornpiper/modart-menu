#!/bin/bash

# 1. Pull latest code (DB is safe because of .gitignore)
git pull origin main

# 2. Install dependencies (Back & Front)
echo "Installing dependencies..."
npm install

# 3. Generate Prisma Client (Important for DB schema updates)
npx prisma generate

# 4. Restart the servers
echo "Restarting PM2..."
pm2 restart all

echo "Deployment Done!"
