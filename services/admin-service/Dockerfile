FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/admin-service/package*.json ./services/admin-service/
COPY services/admin-service/tsconfig.json ./services/admin-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/admin-service/src ./services/admin-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=admin-service

EXPOSE 5008
CMD ["node", "services/admin-service/dist/index.js"]
