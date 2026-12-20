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
function drawTreat(c,gold,rig,t){
  const enter=phase(t,420),reach=phase(t-250,530),out=phase(t-1280,580);
  if(out===1)return;
  c.save();
  const mouthX=rig.x+(gold?212:257),mouthY=rig.y+(gold?321:274);
  const arc=1-reach+out;
  c.translate(mouthX+(gold?-1:1)*(arc*134+(gold?12:24)),mouthY+(gold?14:55)+arc*65-16*Math.sin(arc*Math.PI));
  const scale=enter*(1-out);
  c.scale(scale,scale);c.rotate(gold?.52-.66*reach:-.12);
  const rect=(x,y,w,h,r,color,stroke=false)=>{
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
    if(stroke){c.lineWidth=2.7;c.strokeStyle='#754022';c.stroke()}
  };
  if(gold){
    rect(-19,-44,38,84,18,'#d98c21',true);
    for(let j=0;j<7;j++)for(let i=0;i<3;i++){
      if(j===0&&i!==1&&t>960)continue;
      rect(-16+i*11,-39+j*10,10,9,4,i===1?'#fff183':'#ffce46');
    }
    c.fillStyle='#7ca453';c.beginPath();c.moveTo(-2,49);
    c.quadraticCurveTo(-28,37,-24,-7);c.quadraticCurveTo(-13,10,1,26);
    c.quadraticCurveTo(19,0,26,-4);c.quadraticCurveTo(24,38,-2,49);c.fill();c.stroke();
  }else{
    c.strokeStyle='#753d36';c.lineWidth=9;c.lineCap='round';c.beginPath();
    c.moveTo(-2,-19);c.lineTo(-5,-43);c.lineTo(-18,-52);c.stroke();
    rect(-23,-23,46,58,10,'#ffecd9',true);
    rect(-20,-10+reach*9,40,41-reach*9,8,'#e5a977');
    for(let i=0;i<8;i++)rect(-17+i%4*9,13+Math.floor(i/4)*9,8,8,4,'#61352b');
    rect(-27,-29,54,11,5,'#ffc0aa',true);
  }
  c.restore();
}
function paintAffection(c,gold,rig,b){
  if(b?.shine>0){
    c.save();
    c.translate(rig.x+(gold?338:65),rig.y+(gold?119:123)-18*b.shine);
    c.globalAlpha=b.shine;
    c.scale(b.shine,b.shine);
    for(const size of [15,8]){
      c.fillStyle=gold?"#ffb72f":"#ffab92";
      c.strokeStyle="#fffbe8";c.lineWidth=2.6;
      c.beginPath();c.moveTo(0,-size*1.24);
      for(let i=0;i<4;i++){
        c.quadraticCurveTo(0,0,size*1.24,0);
        c.rotate(Math.PI/2);
      }
      c.stroke();c.fill();
      c.translate(gold?20:-20,25);
    }
    c.restore();
  }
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
