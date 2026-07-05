import express from "express";
import {Server} from "socket.io";

import path from "path";
import { fileURLToPath } from "url";
import { text } from "stream/consumers";

//Create express 
const app = express();
const port = 3000;

// file path for ES module

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename); 

// Static folder 

app.use(express.static(path.join(__dirname,"public"))); 

//Route for home page = index.html 
app.get('/',(req,res)=>{
    // res.sendFile(path.join(__dirname,"public","index.html"));
    res.sendFile(path.join(__dirname,"/public/index.html"));
});

//Route for chat page = chat.html 
app.get('/chat',(req,res)=>{
    res.sendFile(path.join(__dirname,"/public/chat.html"));
});



//Start express server 
const expressServer = app.listen(port,()=>{
    console.log(`Server is running on http://localhost:${port}`);
}); 

//Initialize socket.io after express.listen()

//method 1
// const io = new Server(expressServer);

//method1 (origin)
const io = new Server(expressServer,{
    cors:{
        origin:`http://localhost${port}`,
        methods:["GET","POST"]
    }
});


io.on("connection", (socket) => {

    console.log("New Client Connected :",socket.id);

    //Send from Server to Client
    socket.emit("messagefromServer",{data:"Welcome To Socket Server."});

    socket.on("messagefromClient",(data)=>{
        console.log("Client say : ",data);
        console.log("Client say : ",data.msg);
    });

    //Handle error
    socket.on("error",(err)=>{
        console.error(`Socket error : (${socket.id} )` , err);
    });


    // For Chat.html 
    socket.on("newMessageToServer",(data)=>{
        console.log("Chat Message from client = ",data);

        // Broadcast to All Clients (remark : including sender)
        io.emit("newMessageToClients",{
            text:data.text,
            time:new Date().toISOString()
        });

        // io.emit() = to all clients (including sender)  
        // socket.emit() = return to sender 
        
    });

    //Handle disconnecct
    socket.on("disconnect",(socket)=>{
        console.log("Client disconnected! id : ",socket.id);
    });

    

});

//Graceful Shutdown 
process.on("SIGINT",()=>{
    console.log("SIGINT received. Shutting down gracefully...");
    expressServer.close(()=>{
        console.log("Server closed");;
        process.exit(0);
    });
});

