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

//Helper function ( emit current user count to all sockets in that room)
async function emitRoomCount(roomname) {

    if(!roomname) return;

    const arrsockets = await io.in(roomname).fetchSockets();
    const count = arrsockets.length;

    // io.to(roomname).emit("roomUsers",{
    //     roomname,
    //     count
    // });

     io.in(roomname).emit("roomUsers",{
        roomname,
        count
    });

}



//Default Namespace "/" , join()  leave() in() fetchSockets()
io.on("connection", (socket) => {

    // console.log("New Client Connected :",socket.id);

    // join room handler 
    socket.on("joinRoomFromClient",async(roomname,callback)=>{

        console.log("Before Join Print = ",socket.rooms); //Set(1) { 'E9clkzHgXJNG0qxqAAAD' }

        

        // => Method 1

        //leave all previous room expect it's own room 
        // for(let room of socket.rooms){

        //     // console.log(room);

        //     //remove all rooms (in fact we know that room and socket.id must not be equal)
        //     if(room !== socket.id){
        //         socket.leave(room);
        //     }
        // }

        //join new room 
        // socket.join(roomname);

        // const socketsinRoom = await io.in(roomname).fetchSockets();
        // const usercount = socketsinRoom.length;

        // console.log("socketinRoom = ",socketsinRoom);
        // console.log(`${socket.id} joined ${roomname} , Users Count : ${usercount}`);

        // if(typeof callback === "function"){
        //     callback(roomname,usercount);
        // }

        // //joined alert
        // socket.emit("joinedRoomFromServer",roomname);

        // console.log(`${socket.id} joined ${roomname}`);


        // => Method 2 

        try{

            if(!roomname) return;

            //previous
            const prevRoom = socket.data.currentRoom; //

            //leave previous room
            if(prevRoom && prevRoom !== roomname){
                await socket.leave(prevRoom);
                await emitRoomCount(prevRoom); // update old room (decrase)
            }

            //join new room
            if(socket.data.currentRoom !== roomname){
                await socket.join(roomname);
                socket.data.currentRoom = roomname; // noted = must be set custom room key/value in data obj
            }

            // update new room users (everyone sees increase)
            await emitRoomCount(roomname);

            if(typeof callback === "function"){
                const socket = await io.in(roomname).fetchSockets();
                const usercount = socket.length;
                callback(roomname,usercount);
            }

            //joined alert
            socket.emit("joinedRoomFromServer",roomname);

            console.log(`${socket.id} joined ${roomname}`);


        }catch(err){
            console.error("joinRoomFromClient error : ",err);
        }

    });  

    //Typing Indicator 

    socket.on("typingFromClient",()=>{

        const rooms = [...socket.rooms];
        // console.log(rooms);
        let currentRoom = rooms[1];
        // console.log(currentRoom);

        socket.to(currentRoom).emit("typingFromServer",{
            from: socket.id
        });
    });


    socket.on("stoptypingFromClient",()=>{

        const rooms = [...socket.rooms];
        // console.log(rooms);
        let currentRoom = rooms[1];
        // console.log(currentRoom);

        socket.to(currentRoom).emit("stoptypingFromServer",{
            from:socket.id
        });
    });

    socket.on("messageFromClient",(data)=>{
    
    console.log(socket.rooms);

    //method1
    // const rooms = [...socket.rooms];
    // console.log(rooms);
    // let currentRoom = rooms[1];
    // console.log(currentRoom);

    //method2
    // const rooms = Array.from(socket.rooms);
    // console.log(rooms);     // 0 = socket.id / 1 = room name
    // let currentRoom = rooms[1];
    // console.log(currentRoom);

    //method3
    const [socketid,currentRoom] = Array.from(socket.rooms);
    // console.log(currentRoom);

    if(!currentRoom) return;

    io.to(currentRoom).emit("messageFromServer",{
        room:currentRoom,
        from:socket.id,
        text:data.getinputval
    });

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

