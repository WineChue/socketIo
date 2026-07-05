import express from "express";
import {Server} from "socket.io";

import path from "path";
import {fileURLToPath} from "url";

import http from "http";

//create Express
const app = new express();
const port = 3000;

//create file path for ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

//Static folder
app.use(express.static(path.join(__dirname,"public")));

//start http server 
const server = http.createServer(app); 



//Initialize socket.io before http.listen()

//method 1
// const io = new Server(server);

//method1 (origin)
const io = new Server(server,{
    cors:{
        origin:`http://localhost${port}`,
        methods:["GET","POST"]
    }
});


const initrooms = ["Sales","Marketing","Warehouse","IT"];

//Start Helper Function 


function getStats(){

    // const users = [];

    // namespaceinstance.sockets.forEach((socket)=>{
    //     users.push({
    //         id:socket.id,
    //         name:socket.data.username || `User : ${socket.id.slice(0,4)}`,
    //         room:socket.data.currentRoom || null
    //     });
    // });

    // return users;

    const roomstats = initrooms.map(initroom=>{
        const roomset = io.sockets.adapter.rooms.get(initroom);

        return {
            initroom,
            count: roomset ? roomset.size : 0
        }
    });

    return {
        rooms:roomstats,
        totalusers:io.engine.clientsCount // total socket users
    }

}

function emitStats(){
    io.emit("dashboard:stats",getStats());
}


//End Helper Function

io.on("connection",(socket)=>{
    console.log("Connected to : ",socket.id);

    //dashboard ststs
    emitStats();

    socket.data.username = `User-${socket.id.slice(0,4)}`;
    socket.data.currentRoom = ""; 

    //send room lists 
    socket.emit("roomList",initrooms);

    //Set profile 
    socket.on("setProfileFromClient",(data,callback)=>{

        const name = String(data?.name ?? "").trim().slice(0,20);

        if(!name){
            return callback?.({
                ok:false,
                message:"Name is required"
            });
        }

        socket.data.username = name;

        callback?.({
            ok:true,
            name,
            message:"Name Updated!"
        });

        //Online Users count
        emitOnlineusers();

    });


    //Join Room
    socket.on("joinRoomFromClient",(roomname,callback)=>{
        try{

            roomname = String(roomname || "").trim();

            if(!roomname){
                    return callback?.({
                    ok:false,
                    error:"joined failed"
                });
            }

            if(!initrooms.includes(roomname)){
                return callback?.({
                    ok:false,
                    error:"Invalid Room Name"
                });
            }

            const prevRoom = socket.data.currentRoom;


            // leave old room 
            if(prevRoom && prevRoom !== roomname){
                socket.leave(prevRoom);

                socket.to(prevRoom).emit("systemMessageFromServer",{
                    message:`${socket.data.username} left ${prevRoom}`
                });

                emitStats();

            }
            

            // join new room 

            if(socket.data.currentRoom !== roomname){
                socket.join(roomname);
                socket.data.currentRoom = roomname;
            }

            emitStats();


            //notify other in room 
            socket.to(roomname).emit("systemMessageFromServer",{
                message:`${socket.data.username} joined ${roomname}`
            });

            // callback for response
            callback?.({
                ok:true,
                room:roomname,
                message:`Joined ${roomname}`
            });

        }catch(err){
            console.error("Join Room From Client Error : ",err);
            callback?.({
                ok:false,
                error:"joined failed"
            });
        }
    });


    //chat Message 
    socket.on("messageFromClient",(data,callback)=>{

        const room = socket.data.currentRoom;
        const username = socket.data.username;

        if(!room){
            return callback?.({ok:false,message:"Join a room first"});
        }

        const text = String(data?.getinputval ?? "").trim();

        if(!text){
            return callback?.({ok:false,message:"Empty message"});
        }

        //server to same room client for display 
        io.to(room).emit("messageFromServer",{
            room,
            from:username,
            text:data.getinputval,
            at:new Date().toLocaleTimeString()
        });

        callback?.({ok:true});

    });

    //Admin Announcement Message 
    socket.on("adminMessageFromClient",(data,callback)=>{

        const password = String(data?.password ?? "").trim();
        const text = String(data?.announcementtext ?? "").trim();

        if(password !== "admin123"){
            return callback?.({ok:false,message:"Wrong admin password"});
        }

        if(!text){
            return callback?.({ok:false,message:"Announcement Message is required!"});
        }

        //server to same room client for display 
        io.emit("adminMessageFromServer",{
            text,
            at:new Date().toLocaleTimeString()
        });

        callback?.({ok:true,message:"Announcement sent!"});

    });

    //typing 
    //Typing From Client
    socket.on("typingFromClient",()=>{

        const room = socket.data.currentRoom;
        if(!room) return;

        socket.to(room).emit("typingFromServer",{
            from:socket.data.username
        });
    });

    //Stop Typing From Client
    socket.on("stopTypingFromClient",()=>{

        const room = socket.data.currentRoom;
        if(!room) return;

        socket.to(room).emit("stopTypingFromServer",{
            from:socket.data.username
        });
    });

    //disconnect
    socket.on("disconnect",(reason)=>{
            console.log(`Client ${socket.id} disconnected . Reason : `,reason);

            
            const room = socket.data.currentRoom;
            const username = socket.data.username;

            // after disconnect , send system message to prev room users
            if(room){
                socket.to(room).emit("systemMessageFromServer",{
                    message:`${username} is disconnected!`
                });
            }
        

            //remove typing indicator for disconnected user
            socket.broadcast.emit("stopTypingFromServerToNS",{
                from:socket.data.username
            });
    });


});















//Start the server 
server.listen(port,()=>{
    console.log(`Server listening on http://localhost:${port}`);
    console.log(`Dashboard is http://localhost:${port}/dashboard.html`);
});

