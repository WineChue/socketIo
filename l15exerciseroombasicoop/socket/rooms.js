import { emitRoomCount } from "./main.js";

export function roomHandlers(io,socket){

    //Profile Handler
    socket.on("setProfileFromClient",(data,callback)=>{

        const name = String(data?.name ?? "").trim().slice(0,20);
        if(!name) return callback({ok:false,error:"Name is required"});

        socket.data.userName = name;
        callback({ok:true,name});
    });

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
                await emitRoomCount(io,prevRoom); // update old room (decrase)

                socket.to(socket).emit("systemAlertFromServer",{
                    text:`${socket.data.userName} left.`
                });
            }

            //join new room
            if(socket.data.currentRoom !== roomname){
                await socket.join(roomname);
                socket.data.currentRoom = roomname; // noted = must be set custom room key/value in data obj
            }

            // update new room users (everyone sees increase)
            await emitRoomCount(io,roomname);


            socket.to(roomname).emit("systemAlertFromServer",{
                text:`${socket.data.userName} joined.`
            });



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

    //Message Handler

    socket.on("messageFromClient",(data,callback)=>{
    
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

            if(!currentRoom) return callback?.({ok:false,error:"Join a room first."});

            io.to(currentRoom).emit("messageFromServer",{
                room:currentRoom,
                from:socket.data.userName,
                text:data.getinputval,
                at:Date.now()
            });

            callback?.({ok:true});

        });

}














