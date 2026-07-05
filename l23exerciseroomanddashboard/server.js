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


const initrooms = ["Sales","Marketing","HR","Warehouse","IT"];

let totalmessages = 0;
const roommessagecount = {};
const recentmessages = [];
const activitylogs = [];

initrooms.forEach(initroom=>{
    roommessagecount[initroom] = 0;
});

//Start Helper Function 

function getOnlineUsers(){
        const users = [];

        //***for users data */
        io.sockets.sockets.forEach(socket=>{
            users.push({
                id:socket.id,
                name:socket.data.username || `User-${socket.id.slice(0,4)}`,
                room:socket.data.currentRoom || "-"
            });
        });

        return users;
}

function addActivity(text){

    //add the specified element to the beginning of an array
    activitylogs.unshift({
        text,
        at:new Date().toLocaleTimeString()
    });

    if(activitylogs.length > 5){
        activitylogs.pop(); // remove the last element from an array
    }

}

function getStats(){

    const roomstats = initrooms.map(initroom=>{
        const roomset = io.sockets.adapter.rooms.get(initroom);

        return {
            initroom,
            count: roomset ? roomset.size : 0,
            messagescount: roommessagecount[initroom] || 0
        }
    });

    //[...array] = clone the original array

    const toproom = [...roomstats].sort((a,b)=>b.count-a.count)[0];

    return {
        rooms:roomstats,
        totalusers:io.engine.clientsCount, // total socket users
        totalmessages,
        toproom,
        onlineusers:getOnlineUsers(),
        recentmessages,
        activitylogs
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

    addActivity(`${socket.data.username} connected.`);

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

        addActivity(`${socket.data.username} set profile name .`);
        // dashboard stats 
        emitStats();

        callback?.({
            ok:true,
            name,
            message:"Name Updated!"
        });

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

                addActivity(`${socket.data.username} left ${prevRoom} .`);
                //dashboard
                emitStats();

            }
            

            // join new room 

            if(socket.data.currentRoom !== roomname){
                socket.join(roomname);
                socket.data.currentRoom = roomname;
            }

            addActivity(`${socket.data.username} joined ${roomname} .`);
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
        const payload = {   
            room,
            from:username,
            text:data.getinputval,
            at:new Date().toLocaleTimeString()
        };

        io.to(room).emit("messageFromServer",payload);


        totalmessages++;
        roommessagecount[room]++;

        recentmessages.unshift(payload);

        addActivity(`${socket.data.username} send message in ${room} .`);
        //dashboard
        emitStats();


        callback?.({ok:true});

    });

    //Admin Announcement Message 
    socket.on("adminMessageFromClient",(data,callback)=>{

        const password = String(data?.password ?? "").trim();
        const text = String(data?.announcementtext ?? "").trim();
        const selectedroom = String(data?.selectedroom ?? "").trim();

        if(password !== "admin123"){
            return callback?.({ok:false,message:"Wrong admin password"});
        }

        if(!text){
            return callback?.({ok:false,message:"Announcement Message is required!"});
        }

        //server to all room or selcted room client for display 

        const payload = {       
            text,
            room:selectedroom || "all",
            at:new Date().toLocaleTimeString()
        };

        if(selectedroom){
            io.to(selectedroom).emit("adminMessageFromServer",payload);
            addActivity(`Admin Sent Announcement to ${selectedroom} room .`);
            //dashboard
            emitStats();
        }else{
            io.emit("adminMessageFromServer",payload);
            addActivity(`Admin Sent Announcement to All rooms .`);
            //dashboard
            emitStats();
        }

        callback?.({ok:true,message:"Announcement sent!"});

    });

    //Reset stats
    socket.on("resetstatsFromClient",(data,callback)=>{

        const password = String(data?.password ?? "").trim();

        if(password !== "admin123"){
            return callback?.({ok:false,message:"Wrong admin password"});
        }

        totalmessages = 0;

        initrooms.forEach(initroom=>{
            roommessagecount[initroom] = 0;
        })

        activitylogs.length =0;
        recentmessages.length = 0;

        addActivity(`Admin Sent Dashboard statistics .`);
        //dashboard
        emitStats();

        callback?.({ok:true,message:"Reset successfully!"});

    });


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

            addActivity(`${socket.data.username} disconnected .`);
            //dashboard
            emitStats();
    });


});















//Start the server 
server.listen(port,()=>{
    console.log(`Server listening on http://localhost:${port}`);
    console.log(`Dashboard is http://localhost:${port}/dashboard.html`);
});

