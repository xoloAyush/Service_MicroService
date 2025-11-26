require('dotenv').config();
const app = require('./src/app');
const { createServer } = require("http");

const { initializeSocketServer } = require('./src/sockets/socket.server');

const httpServer = createServer(app);

initializeSocketServer(httpServer)

httpServer.listen(3005, () => {
  console.log('AI Buddy Server is running on port 3005');
})