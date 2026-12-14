FROM node:22-alpine

WORKDIR /app

ARG APP_VERSION=unknown
ENV APP_VERSION=$APP_VERSION

COPY package*.json ./

RUN npm ci --omit=dev

COPY src ./src
COPY migrations ./migrations

EXPOSE 3000

CMD ["npm", "start"]
