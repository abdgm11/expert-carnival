FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --only=production
COPY app.js ./app.js
EXPOSE 3000
ENV PORT=3000 ORIGIN=* RATE_LIMIT_WINDOW_MS=900000 RATE_LIMIT_MAX=200 DATA_PATH=/data/data.json FIRST_MOVE_WINDOW_MS=86400000
RUN apk add --no-cache curl
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD curl -fsS http://localhost:$PORT/ || exit 1
CMD ["node","app.js"]
