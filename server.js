
const express=require("express");
const http=require("http");
const {Server}=require("socket.io");
const app=express(), server=http.createServer(app), io=new Server(server);
app.use(express.static("public"));
const rooms=new Map();

function code(){return Math.random().toString(36).slice(2,7).toUpperCase();}
function room(c){if(!rooms.has(c))rooms.set(c,{players:new Map(),started:false});return rooms.get(c);}

io.on("connection",s=>{
 s.on("createRoom",({name})=>{
   let c=code(); while(rooms.has(c)) c=code();
   const r=room(c); r.players.set(s.id,{id:s.id,name:String(name||"Oyuncu").slice(0,16),team:null,x:0,z:4,rot:0});
   s.join(c); s.data.room=c;
   s.emit("roomJoined",{code:c,host:true,players:[...r.players.values()]});
   io.to(c).emit("players",[...r.players.values()]);
 });
 s.on("joinRoom",({code:c,name})=>{
   c=String(c||"").trim().toUpperCase();
   if(!rooms.has(c)) return s.emit("errorMsg","Bu oda bulunamadı.");
   const r=rooms.get(c);
   if(r.players.size>=4)return s.emit("errorMsg","Oda dolu (4/4).");
   r.players.set(s.id,{id:s.id,name:String(name||"Oyuncu").slice(0,16),team:null,x:0,z:4,rot:0});
   s.join(c);s.data.room=c;s.emit("roomJoined",{code:c,host:false,players:[...r.players.values()]});
   io.to(c).emit("players",[...r.players.values()]);
 });
 s.on("chooseTeam",team=>{
   const r=rooms.get(s.data.room),p=r?.players.get(s.id); if(!p)return;
   if(!["red","blue"].includes(team))return;
   const n=[...r.players.values()].filter(x=>x.team===team).length;
   if(n>=2)return s.emit("errorMsg","Bu takım dolu.");
   p.team=team;io.to(s.data.room).emit("players",[...r.players.values()]);
 });
 s.on("startMatch",()=>{
   const r=rooms.get(s.data.room);if(!r)return;
   const p=[...r.players.values()];
   if(p.length!==4)return s.emit("errorMsg","Maç için 4 oyuncu gerekli.");
   if(p.filter(x=>x.team==="red").length!==2||p.filter(x=>x.team==="blue").length!==2)
     return s.emit("errorMsg","Takımlar 2'ye 2 olmalı.");
   r.started=true;io.to(s.data.room).emit("matchStart");
 });
 s.on("move",d=>{
   const r=rooms.get(s.data.room),p=r?.players.get(s.id);if(!p)return;
   p.x=Math.max(-13,Math.min(13,+d.x||0));p.z=Math.max(-8,+d.z||0);p.rot=+d.rot||0;
   s.to(s.data.room).emit("playerMove",{id:s.id,x:p.x,z:p.z,rot:p.rot});
 });
 s.on("disconnect",()=>{
   const c=s.data.room,r=rooms.get(c);if(!r)return;
   r.players.delete(s.id);io.to(c).emit("players",[...r.players.values()]);
   if(!r.players.size)rooms.delete(c);
 });
});
server.listen(process.env.PORT||3000);
