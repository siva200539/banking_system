FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/banking-service/package*.json ./services/banking-service/
COPY services/banking-service/tsconfig.json ./services/banking-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/banking-service/src ./services/banking-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=banking-service

EXPOSE 5002
CMD ["node", "services/banking-service/dist/index.js"]
