import {Server} from "socket.io";
import { typingHandlers } from "./typing.js";
import { roomHandlers } from "./rooms.js";

export function initSocket(expServer,port){
    const io = new Server(expServer,{
        cors:{
            origin:`https://localhost:${port}`,
            methods:["GET","POST"]
        }
    });

    io.on("connection",(socket)=>{

        console.log("New Client : ",socket.id);

        socket.data.currentRoom = null;
        socket.data.userName = `User-${socket.id.slice(0,4)}`;

        //room handler 
        roomHandlers(io,socket);

        //typing Handler
        typingHandlers(socket);

        //system alert
        socket.on("disconnect",()=>{

            const room = socket.data.currentRoom;

            //socket already left rooms on disconnect
            emitRoomCount(io,room);

            socket.to(room).emit("systemAlertFromServer",{
                text:`${socket.data.userName} disconnected.`
            });
        });
        
    });


}



//Helper function ( emit current user count to all sockets in that room)
export async function emitRoomCount(io,roomname) {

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