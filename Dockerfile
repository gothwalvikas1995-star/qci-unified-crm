# Single-image build: builds the SPA, serves it from the API.
FROM node:22-alpine AS build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install
COPY client/ ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --omit=dev
COPY server/ ./
COPY --from=build /app/client/dist /app/client/dist
RUN node --no-warnings seed.js
ENV PORT=4000
EXPOSE 4000
CMD ["node", "--no-warnings", "index.js"]
