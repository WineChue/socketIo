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

//Start  Helper Function

function emitNamespaceCount(namespaceinstance,endpoint){
    namespaceinstance.emit("userCountFromServerToNS",{
        ns:endpoint,
        count:namespaceinstance.sockets.size
    });
}

//room users count inside namespace
function getRoomCount(namespaceinstance,roomname){

    if(!roomname) return;

    return namespaceinstance.adapter.rooms.get(roomname)?.size ?? 0;

}


//Helper function ( emit current user count to all sockets in that room)
export async function emitRoomCount(namespaceinstance,roomname) {

    if(!roomname) return;

    const arrsockets = await namespaceinstance.in(roomname).fetchSockets();
    const count = arrsockets.length;

    // namespaceinstance.to(roomname).emit("userCountFromToNSRoom",{
    //     roomname,
    //     count
    // });

     namespaceinstance.to(roomname).emit("userCountFromServerToNSRoom",{
        roomname,
        count:getRoomCount(namespaceinstance,roomname)
    });
}

function getOnlineUsers(namespaceinstance){

    const users = [];

    namespaceinstance.sockets.forEach((socket)=>{
        users.push({
            id:socket.id,
            name:socket.data.username || `User : ${socket.id.slice(0,4)}`,
            room:socket.data.currentRoom || null
        });
    });

    return users;

}

function emitOnlineusers(namespaceinstance){
    namespaceinstance.emit("onlineUsersFromServer",getOnlineUsers(namespaceinstance));
}



//End  Helper Function


// Root namespaces "/" used only to send namespce list

io.on("connection",(socket)=>{
    console.log("Client Connected to root / ",socket.id);
    socket.emit("nslist",namespaces);
});

//Create socket.io messages dynamically 
namespaces.forEach(namespace=>{

    const thisNS = io.of(namespace.endpoint);

    thisNS.on("connection",(socket)=>{

        console.log(`Connected to ${namespace.endpoint} : `,socket.id);

        socket.data.username = `User : ${socket.id.slice(0,4)}`;
        socket.data.currentRoom = null;

        //Welcome message per namespace 
        socket.emit(("welcome"),{
            ns:namespace.endpoint,
            msg:`Server reply : Welcome to ${namespace.name} namespace.`
        });

        //send room list of this namespace
        socket.emit("roomList",namespace.rooms);


        //send user count to everyone in this namespace
        emitNamespaceCount(thisNS,namespace.endpoint);

        //Online Users
        emitOnlineusers(thisNS);

        //Set profile 
        socket.on("setProfileFromClient",(data,callback)=>{

            const name = String(data?.name ?? "").trim().slice(0,20);

            if(!name){
                return callback?.({
                    ok:false,
                    err:"Name is required"
                });
            }

            socket.data.username = name;

            callback?.({
                ok:true,
                name
            });

            //Online Users
            emitOnlineusers(thisNS);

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

                if(!namespace.rooms.includes(roomname)){
                    return callback?.({
                        ok:false,
                        error:"Invalid Room Name"
                    });
                }

                const prevRoom = socket.data.currentRoom;


                // leave old room 
                if(prevRoom && prevRoom !== roomname){
                    socket.leave(prevRoom);

                    emitRoomCount(thisNS,prevRoom);

                    socket.to(prevRoom).emit("systemMessageFromServer",{
                        text:`${socket.data.username} left ${prevRoom}`
                    });

                }
                

                // join new room 

                if(socket.data.currentRoom !== roomname){
                    socket.join(roomname);
                    socket.data.currentRoom = roomname;
                }

                // update room users count 
                emitRoomCount(thisNS,roomname);

                //Online Users
                emitOnlineusers(thisNS);

                //notify other in room 
                socket.to(roomname).emit("systemMessageFromServer",{
                    text:`${socket.data.username} joined ${roomname}`
                });

                // callback for response
                callback?.({
                    ok:true,
                    room:roomname,
                    count:getRoomCount(thisNS,roomname)
                }) ;

            }catch(err){
                console.error("Join Room From Client Error : ",err);
                callback?.({
                    ok:false,
                    error:"joined failed"
                });
            }
        });
            

        

        //Chat message Handler with current namespace
        socket.on("messageFromClientToNS",(data,callback)=>{

            // console.log(`Message in ${namespace.endpoint} : `,data);

            const room = socket.data.currentRoom;

            if(!room){
                return callback?.({ok:false,err:"Join a room first"});
            }

            const text = String(data?.getinputval ?? "").trim();

            if(!text){
                return callback?.({ok:false,err:"Empty message"});
            }

            //server to same room client for display 
            thisNS.to(room).emit("messageFromServerToNS",{
                ns:namespace.endpoint,
                room,
                from:socket.data.username,
                text:data.getinputval,
                at:new Date().toLocaleTimeString()
            });

            callback?.({ok:true});

        });

        
        //Typing From Client
        socket.on("typingFromClientNS",()=>{

            const room = socket.data.currentRoom;
            if(!room) return;

            socket.to(room).emit("typingFromServerNS",{
                ns:namespace.endpoint,
                from:socket.data.username
            });
        });

        //Stop Typing From Client
        socket.on("stopTypingFromClientNS",()=>{

            const room = socket.data.currentRoom;
            if(!room) return;

            socket.to(room).emit("stopTypingFromServerNS",{
                ns:namespace.endpoint,
                from:socket.data.username
            });
        });

        //Private Message 

        socket.on("privateMessageFromClient",(data,callback)=>{

            const toSocketId = String(data?.to ?? "").trim();
            const text = String(data?.text ?? "").trim();

            if(!toSocketId){
                return callback?.({
                    ok:false,
                    error:"Receiver socket ID is required"
                });
            }

            if(!text){
                return callback?.({
                    ok:false,
                    error:"Message is required"
                });
            }

            const receiver = thisNS.sockets.get(toSocketId);

            if(!receiver){
                return callback?.({
                    ok:false,
                    error:"User Not Found!"
                });
            }

            //for receiver display 
            receiver.emit("privateMesssageFromServer",{
                from:socket.data.username,
                fromId:socket.id, //optional
                text,
                at:new Date().toLocaleDateString()
            }); 

            //for sender display 
            socket.emit("privateMesssageFromServer",{
                from:"Me",
                // fromId:socket.id, //optional
                text,
                at:new Date().toLocaleDateString()
            }); 


            callback?.({ok:true});

        });


        socket.on("disconnect",(reason)=>{
            console.log(`Client ${socket.id} disconnected from ${namespace.endpoint}. Reason :`,reason);

            // after disconnect , send user count to everyone in this namespace
            emitNamespaceCount(thisNS,namespace.endpoint);
            
            //Online Users
            emitOnlineusers(thisNS);

            //remove typing indicator for disconnected user
            socket.broadcast.emit("stopTypingFromServerToNS",{
                ns:namespace.endpoint,
                from:socket.data.username
            });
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

