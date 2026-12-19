const poseSets = {};
for (const id of ["gold","blond"]) {
  let ready;
  Object.defineProperty(poseSets,id,{enumerable:true,get(){
    if(!ready){
      const img = new Image();
      img.src="../assets/characters/"+(id==="gold"?"gold-contact":"blond")+"-poses.png";
      ready=Promise.all([img.decode(),buildFaces(id).catch(err=>console.error(err)),loadStanding(id)])
        .then(([,faces,standing])=>({...loadFigure(img,id),faces,standing}))
        .catch(e=>{ready=undefined;throw e});
    }
    return ready;
  }});
  if(!window.petApi?.deferCharacter)void poseSets[id];
}
function mouseDevice(c,gold,s) {
  const {x,y}=mouseCenter(gold,s);
  c.save(); c.translate(x,y);
  c.rotate(.05);
  c.lineWidth=2;
  const box=(y,color)=>{
    c.fillStyle=color;
    c.beginPath();c.roundRect(-35,y,70,61,[22,22,28,28]);c.fill();
    c.strokeStyle="#69484d";c.stroke();
  };
  c.scale(.88,.94);
  box(-27,"#b1858b");box(-32,"#ffe3ea");
  c.beginPath();c.moveTo(-34,0);c.lineTo(34,0);c.moveTo(0,0);c.lineTo(0,29);c.stroke();
  // Operator's left appears on the viewer's right.
  for(const b of [1,2,3]) {
    c.fillStyle=s.buttons.has(b)?"#fc719c":b===3?"#997381":"#fff3f1";
    c.beginPath();
    if(b===3)c.roundRect(-5,2+4*s.wheel,10,16,4);
    else c.roundRect(b===1?2:-31,2,29,23,b===1?[3,3,20,3]:[3,3,3,20]);
    c.fill();
  }
  c.restore();
}
function paintPose(canvas,id,poses,s){
  const c=canvas.getContext("2d");
  const gold=id==="gold";
  c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);
  if(s.standing)return paintStanding(c,gold,poses,s);
  const k=canvas.width/(gold?580:540);
  c.save();
  if(s.carry){
    const {angle,dy}=s.carry;
    const half=canvas.width/2;
    c.translate(half,half+canvas.height*dy);
    c.rotate(angle);
    c.translate(-half,-half);
  }
  const frameTransform=c.getTransform();
  c.transform(k,0,0,k,k*(gold?59:16),k*(gold?-23:7));
  const rig=projection(id,s);
  if(s.gesture)c.drawImage(poses.seat,rig.x,rig.y);
  else{
    c.drawImage(poses.back,rig.x,rig.y);
    drawFace(c,gold,poses,rig,s.face);
  }
  keyboard.draw(c,gold,s.highlight===false?[]:s.held);
  mouseDevice(c,gold,s);
  if(drawSurface===undefined)drawSurface=createSurface();
  const plate=poses.front[rig.mouse];
  {
    const frame=(drawSurface||softwareSeated)(plate,gold,rig);
    c.save();c.setTransform(frameTransform);c.drawImage(frame,0,0,canvas.width,canvas.height);c.restore();
  }
  if(s.gesture)drawSeatedHead(c,gold,poses,rig,s);
  paintAffection(c,gold,rig,s.gesture);
  if(s.projections?.length)keyboard.drawProjections(c,s.projections);
  if(s.ring<1){
    c.save();c.globalAlpha=1-s.ring;c.lineWidth=3;
    c.strokeStyle=s.button===2?"#63bde4":"#ff799c";
    c.beginPath();c.arc(mouseCenter(gold,s).x+(s.button===1?16:s.button===2?-16:0),mouseCenter(gold,s).y+10,6+s.ring*20,0,Math.PI*2);c.stroke();c.restore();
  }
  c.restore();
}
