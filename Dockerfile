# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY server/package*.json ./server/
RUN cd server && npm ci

COPY client/package*.json ./client/
RUN cd client && npm ci

# Copy source
COPY server/ ./server/
COPY client/ ./client/

# Build server TypeScript
RUN cd server && npx tsc

# Build client
RUN cd client && npm run build

# Production stage
FROM node:20-alpine
WORKDIR /app

# Copy built server
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/package*.json ./server/
RUN cd server && npm ci --production

# Copy built client
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 3001

ENV NODE_ENV=production
ENV PORT=3001

CMD ["node", "server/dist/index.js"]
