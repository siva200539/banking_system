FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/auth-service/package*.json ./services/auth-service/
COPY services/auth-service/tsconfig.json ./services/auth-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/auth-service/src ./services/auth-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=auth-service

EXPOSE 5001
CMD ["node", "services/auth-service/dist/index.js"]
