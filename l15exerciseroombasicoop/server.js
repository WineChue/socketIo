// Method 2 (using socket.data)

import express from "express";


import path from "path";
import { fileURLToPath } from "url";
import { text } from "stream/consumers";

import { namespaces } from "./data/namespace.js";

import { initSocket } from "./socket/main.js";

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

//Init socket.io
const io = initSocket(expressServer,port);


//Graceful Shutdown 
process.on("SIGINT",()=>{
    console.log("SIGINT received. Shutting down gracefully...");
    expressServer.close(()=>{
        console.log("Server closed");;
        process.exit(0);
    });
});

