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

    socket.emit("welcome",{ns:"/",msg:"Welcome to default namespace."});

    socket.on("messageFromClient",(data)=>{
        console.log("Message from client on / :",data);

        io.emit("messageFromServer",{
            ns:"/",
            text:data.getinputval
        });
    });


    //Handle error
    socket.on("error",(err)=>{
        console.error(`Socket error : (${socket.id} )` , err);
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

