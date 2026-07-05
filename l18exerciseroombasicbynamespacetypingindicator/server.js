// Method 2 (using socket.data)

import express from "express";
import {Server} from "socket.io";

import path from "path";
import { fileURLToPath } from "url";
import { text } from "stream/consumers";

import { namespaces } from "./data/namespace.js";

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

//Helper 
function emitNamespaceCount(namespaceinstance,endpoint){
    namespaceinstance.emit("userCountFromServerToNS",{
        ns:endpoint,
        count:namespaceinstance.sockets.size
    });
}

io.on("connection",(socket)=>{
    console.log("Client Connected to root / ",socket.id);
    socket.emit("nslist",namespaces);
});

//Create socket.io messages dynamically 
namespaces.forEach(namespace=>{

    const thisNS = io.of(namespace.endpoint);

    thisNS.on("connection",(socket)=>{

        console.log(`Connected to ${namespace.endpoint} : `,socket.id);

        //Welcome message per namespace 
        socket.emit(("welcome"),{
            msg:`Server reply : Welcome to ${namespace.name} namespace.`
        });

        //send user count to everyone in this namespace
        emitNamespaceCount(thisNS,namespace.endpoint);
        

        //Chat message Handler with current namespace
        socket.on("messageFromClientToNS",(data)=>{

            // console.log(`Message in ${namespace.endpoint} : `,data);

            //server to client for display 
            thisNS.emit("messageFromServerToNS",{
                from:socket.id,
                text:data.getinputval,
                at:new Date().toLocaleTimeString()
            });


        });

        
        //Typing From Client
        socket.on("typingFromClientNS",()=>{
            socket.broadcast.emit("typingFromServerNS",{
                ns:namespace.endpoint,
                from:socket.id
            });
        });

        //Stop Typing From Client
        socket.on("stopTypingFromClientNS",()=>{
            socket.broadcast.emit("stopTypingFromServerNS",{
                ns:namespace.endpoint,
                from:socket.id
            });
        });

        socket.on("disconnect",(reason)=>{
            console.log(`Client ${socket.id} disconnected from ${namespace.endpoint}. Reason :`,reason);

            // after disconnect , send user count to everyone in this namespace
            emitNamespaceCount(thisNS,namespace.endpoint);
            
        });

        
    });

});


//Graceful Shutdown 
process.on("SIGINT",()=>{
    console.log("SIGINT received. Shutting down gracefully...");
    expressServer.close(()=>{
        console.log("Server closed");
        process.exit(0);
    });
});

