FROM node:20-alpine
WORKDIR /app

# Copy root config files
COPY package*.json tsconfig.json ./

# Copy shared package configs
COPY services/shared/package*.json ./services/shared/
COPY services/shared/tsconfig.json ./services/shared/

# Copy Gateway package configs
COPY services/gateway/package*.json ./services/gateway/
COPY services/gateway/tsconfig.json ./services/gateway/

# Install dependencies for all workspaces
RUN npm install --include=dev

# Copy source code
COPY services/shared/src ./services/shared/src
COPY services/gateway/src ./services/gateway/src

# Compile typescript
RUN npm run build --workspace=services/shared
RUN npm run build --workspace=gateway

EXPOSE 5000
CMD ["node", "services/gateway/dist/index.js"]
