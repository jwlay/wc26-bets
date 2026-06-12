# ---- build stage: bundle the frontend ----
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY shared ./shared
COPY web ./web
COPY public ./public
RUN npm run build

# ---- runtime stage ----
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY server ./server
COPY shared ./shared
COPY --from=build /app/public ./public

ENV DB_PATH=/data/wc26.sqlite
ENV PORT=3000
VOLUME /data
EXPOSE 3000
CMD ["node", "server/index.js"]
