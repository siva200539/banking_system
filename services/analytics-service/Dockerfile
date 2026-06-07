FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/analytics-service/package*.json ./services/analytics-service/
COPY services/analytics-service/tsconfig.json ./services/analytics-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/analytics-service/src ./services/analytics-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=analytics-service

EXPOSE 5007
CMD ["node", "services/analytics-service/dist/index.js"]
