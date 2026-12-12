const path = require('path');
const dotenv = require('dotenv');
dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

const config = {
  port: process.env.PORT ,

  db: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },

  redisUrl: process.env.REDIS_URL,
  jwtSecret: process.env.JWT_SECRET,
};

module.exports = config;
