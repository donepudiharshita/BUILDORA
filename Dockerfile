FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production BUILDORA_LOCAL_DEMO=0 PORT=10000
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/tsconfig.json ./
COPY --from=builder /app/backend ./backend
COPY --from=builder /app/mcp ./mcp
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/dist ./dist
USER node
EXPOSE 10000
CMD ["npm", "start"]
