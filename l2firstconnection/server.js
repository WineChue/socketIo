import express from "express";
import {Server} from "socket.io";

import path from "path";
import { fileURLToPath } from "url";

//Create express 
const app = express();
const port = 3000;

// file path for ES module

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename); 

// Static folder 

app.use(express.static(path.join(__dirname,"public"))); 

//Start express server 
const expressServer = app.listen(port,()=>{
    console.log(`Server is running on http://localhost:${port}`);
}); 

//Initialize socket.io after express.listen()
const io = new Server(expressServer);


io.on("connection", (socket) => {
    console.log("New Client Connected :",socket.id);
});



