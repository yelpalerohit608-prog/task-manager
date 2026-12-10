FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN apk add --no-cache python3 make g++ && npm install --omit=dev && apk del python3 make g++
COPY . .
ENV PORT=3000 DB_PATH=/data/tasks.db
VOLUME /data
EXPOSE 3000
CMD ["node", "src/server.js"]
