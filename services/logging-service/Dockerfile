FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/logging-service/package*.json ./services/logging-service/
COPY services/logging-service/tsconfig.json ./services/logging-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/logging-service/src ./services/logging-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=logging-service

EXPOSE 5006
CMD ["node", "services/logging-service/dist/index.js"]
