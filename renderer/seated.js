// The moving skull pivots at the neck. The chair stays behind the shoulders.
// The seated plates share the same coordinates as the registered face layers.
function seatedLayers(back,gold){
  const w=back.width,h=back.height,head=textureCanvas(w,h),seat=textureCanvas(w,h);
  const edge=new Path2D(gold?
    "M0 0H418V331H303L310 378Q215 435 114 378L121 331H0Z":
    "M0 0H512V203H382L369 222Q394 233 367 258Q358 268 342 262Q319 300 255 297Q198 297 180 263Q153 272 140 246Q136 236 146 223L130 203H0Z");
  const ctx=head.getContext("2d");
  ctx.clip(edge);
  ctx.drawImage(back,0,0);
  if(gold){
    const fade=ctx.createLinearGradient(0,331,0,386);
    fade.addColorStop(0,"#fff");fade.addColorStop(1,"#fff0");
    ctx.globalCompositeOperation="destination-in";
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
  }
  const c=seat.getContext("2d");
  c.drawImage(back,0,0);
  c.save();
  c.clip(new Path2D(gold?'M0 0H420V346H0Z':'M0 0H512V237H363V268L300 298L220 298L135 269V237H0Z'));c.clearRect(0,0,w,h);
  const top=gold?346:222;
  const fabric=c.createLinearGradient(0,top,0,370);
  fabric.addColorStop(0,"#f9b9c4");fabric.addColorStop(1,"#d47e8e");
  c.fillStyle=fabric;
  c.beginPath();c.roundRect(gold?68:111,top,gold?288:280,192,49);c.fill();
  if(gold){
    c.beginPath();c.roundRect(119,320,189,79,30);c.clip();
    c.drawImage(back,119,354,189,22,119,320,189,30);
  }else{
    c.strokeStyle="#663939";c.lineWidth=3;c.stroke();
    c.beginPath();c.roundRect(125,226,248,191,45);c.strokeStyle="#e19399";c.lineWidth=1.5;c.stroke();
  }
  c.restore();
  return {seat,head};
}

function drawSeatedHead(c,gold,poses,rig,s){
  const b=s.gesture;
  const x=gold?212:257,y=gold?334:286;
  c.save();
  c.translate(rig.x+x+b.dx,rig.y+y+b.dy);
  c.rotate(b.roll);
  c.translate(-x,-y);
  c.drawImage(poses.head,0,0);
  drawFace(c,gold,poses,{x:0,y:0},s.face);
  c.restore();
}
function paintAffection(c,gold,rig,b){
  if(!b?.heart)return;
  c.save();
  c.translate(rig.x+(gold?358:429),rig.y+(gold?116:110)-24*b.heart);
  c.scale(b.heart,b.heart);
  c.rotate(.23);
  c.lineWidth=4;c.strokeStyle="#fff6ed";c.fillStyle=gold?"#ff9040":"#fd7088";
  const shape=new Path2D("M0 16C-40 -9 -10 -26 0 -11C12 -26 39 -8 0 16Z");
  c.stroke(shape);c.fill(shape);
  c.restore();
}
