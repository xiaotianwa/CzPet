// A damped pendulum below the grip. Positive rotation trails rightward
// motion to the left. The desktop window itself follows the pointer exactly.
function carryState(now){
  return {time:now,lastMove:-Infinity,angle:0,trail:0,angularSpeed:0,lift:0,speed:0,x:0,y:0};
}
function carryInput(s,v,now){
  s.x=Math.tanh(v.x/1.1);
  s.y=Math.tanh(v.y/1.3);
  s.lastMove=now;
}
function stepCarry(s,now,held,gold){
  let dt=Math.max(0,Math.min(now-s.time,80))/1000;
  s.time=now;
  const follow=held?Math.exp(-Math.max(0,now-s.lastMove-24)/64):0;
  const angle=s.x*follow*(gold?5:7);
  const lift=held?2.1+s.y*follow*.7:0;
  while(dt>0){
    const h=Math.min(dt,1/120);
    s.angularSpeed+=((angle-s.angle)*235-19*s.angularSpeed)*h;
    s.angle+=s.angularSpeed*h;
    s.trail+=(s.angle-s.trail)*h*10;
    s.speed+=((lift-s.lift)*460-27*s.speed)*h;
    s.lift+=s.speed*h;
    dt-=h;
  }
  return Math.abs(s.angle-angle)+Math.abs(s.lift-lift)+
    .05*(Math.abs(s.speed)+Math.abs(s.angularSpeed))+follow>.008;
}
if(typeof module!=="undefined")module.exports={carryState,carryInput,stepCarry};


function pickUp(s,face,now){
  s.start=s.time=now;
  s.lastMove=-Infinity;
  reaction(face,now,face.gold?6:5,face.gold?2400:900,4);
}
function putDown(s,face,now){
  s.lastMove=-Infinity;
  face.tx=face.ty=0;
  reaction(face,now,face.gold?12:10,face.gold?920:650,4);
}

function sampleCarry(s,face,pose,now,held,gold){
  const moving=stepCarry(s,now,held,gold);
  const lift=clamp(s.lift/2.1,0,1.35);
  if(held){
    face.tx=clamp(s.angle/5,-1,1);
    face.ty=clamp((s.lift-2.1)*.9,-1,1);
    face.lookAt=now;
    const t=(now-s.start)/1000;
    pose.standing={
      t:gold?t*.72:t,lean:s.angle/7,lag:s.trail/7,
      energy:Math.min(1,Math.abs(s.angle)/7+Math.abs(s.lift-2.1)*.7),
      pluck:(gold?.54:1)*phase(t,.14)*Math.exp(-Math.max(0,t-.15)*5),
      angle:s.angle*.010+.012*Math.sin(t*3.4),
      top:.138-lift*.03+.006*Math.sin(t*4.3)
    };
  }else if(moving){
    // Only the seated scene settles after release.
    pose.carry={angle:s.angle*.006,dy:-.015*lift};
  }
  return held||moving;
}

// Register the existing expression layers against the standing portraits.
// Inverse mapping keeps the iris texture from the original full-length art.
async function loadStanding(id){
  const gold=id==="gold",img=new Image();
  img.src="../assets/characters/"+id+"-front.png";
  await img.decode();
  const align=gold?new DOMMatrix([1.84,0,0,2.04,-96,-53]):
    new DOMMatrix([1.30,.038,0,1.35,-2,-24]);
  const back=textureCanvas(400,360),ctx=back.getContext("2d");
  ctx.setTransform(align.inverse());
  ctx.drawImage(img,0,0);
  const skin=textureCanvas(img.width,img.height),g=skin.getContext("2d");
  if(gold)g.clip(new Path2D("M0 0H600V1250L518 1260Q519 1287 348 1279L340 1269L343 1200Q344 1148 318 1078L268 1078Q248 1150 252 1195L254 1266Q161 1296 77 1273L0 1263Z"));
  g.drawImage(img,0,0);
  return {img:skin,align,back,mesh:buildStandingMesh(id,img.width,img.height)};
}

function paintStanding(c,gold,poses,s){
  const {img,align,back,mesh}=poses.standing;
  const height=c.canvas.height*(s.standing.height??standingHeight),scale=height/img.height;
  projectStanding(mesh,s.standing,img.height);
  if(drawSurface===undefined)drawSurface=createSurface();
  const frame=drawSurface?drawSurface(img,gold,{mesh}):softwareSurface(mesh,img);
  c.drawImage(frame,0,0,c.canvas.width,c.canvas.height);
  const pivot=img.height*.19;
  c.save();
  c.translate(c.canvas.width*(.5+(s.standing.offset||0)),c.canvas.height*s.standing.top+pivot*scale);
  c.rotate(s.standing.angle);
  c.scale(scale,scale);
  c.translate(gold?-294:-341,-pivot);
  c.transform(align.a,align.b,align.c,align.d,align.e,align.f);
  drawFace(c,gold,{back,faces:poses.faces},{x:0,y:0},s.face);
  c.restore();
}
