const { Server } = require("socket.io");
const http = require("http");
const jwt = require("jsonwebtoken");

const cookie = require("cookie");

const agent = require('../agent/agent')

async function initializeSocketServer(httpServer) {

    const io = new Server(httpServer,{});

    io.use((socket, next) => {
        const cookies = socket.handshake.headers.cookie
        const { token } = cookie? cookie.parse(cookies): {};

        if(!token){
            return next(new Error("token not provided"));
        }

        try{
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            socket.user = decoded;
            socket.token = token
            next();

        }catch(err){
            return next(new Error("authentication error"));
        }

    })

io.on("connection", (socket) => {
  
  console.log(socket.user, socket.token)

  socket.on('message', async(data)=>{
    // console.log("received mssg :", data)

    const agentResponse = await agent.invoke({
        messages: [
            {
                role: "user",
                content: data
            }
        ]
    },{
        metadata:{
            token : socket.token
        }
    })
    // console.log("agent response:", agentResponse)

    const lastMessage = agentResponse.messages[ agentResponse.messages.length-1]

    socket.emit('message ai',lastMessage.content)
  })
});

// io.listen(3005);

}

module.exports = { initializeSocketServer };

//  npm i @langchain/core @langchain/langgraph @langchain/google-genai zod