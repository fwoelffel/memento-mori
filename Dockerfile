# Only named paths are copied: Docker ignores .dockerignore when it builds from a Git address.
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html ./
COPY public ./public
COPY src ./src
RUN npm run build:server

# Node runs the TypeScript of the server as it is, and the server has no dependency.
FROM node:26-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "src/server/main.ts"]
