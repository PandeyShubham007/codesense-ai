FROM node:20-alpine AS base
WORKDIR /app

# Git is needed at runtime because the app shallow-clones repos to analyze them
RUN apk add --no-cache git

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

FROM base AS runner
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .

EXPOSE 4000
CMD ["node", "src/server.js"]
