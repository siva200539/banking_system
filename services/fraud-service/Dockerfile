FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/fraud-service/package*.json ./services/fraud-service/
COPY services/fraud-service/tsconfig.json ./services/fraud-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/fraud-service/src ./services/fraud-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=fraud-service

EXPOSE 5004
CMD ["node", "services/fraud-service/dist/index.js"]
