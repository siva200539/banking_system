FROM node:20-alpine
WORKDIR /app

COPY package*.json tsconfig.json ./
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/
COPY services/notification-service/package*.json ./services/notification-service/
COPY services/notification-service/tsconfig.json ./services/notification-service/

RUN npm install --include=dev

COPY services/shared/src ./services/shared/src
COPY services/notification-service/src ./services/notification-service/src

RUN npm run build --workspace=services/shared
RUN npm run build --workspace=notification-service

EXPOSE 5005
CMD ["node", "services/notification-service/dist/index.js"]
