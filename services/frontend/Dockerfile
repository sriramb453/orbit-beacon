
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

COPY build.js serve.js ./

COPY src ./src

RUN npm run build

EXPOSE 8080

CMD ["npm", "start"]

