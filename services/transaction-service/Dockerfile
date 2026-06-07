FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/transaction-service/package*.json ./services/transaction-service/
COPY services/transaction-service/tsconfig.json ./services/transaction-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/transaction-service/src ./services/transaction-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=transaction-service

EXPOSE 5003
CMD ["node", "services/transaction-service/dist/index.js"]
