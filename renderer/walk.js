(async()=>{
  const id=new URLSearchParams(location.search).get("character")==="gold"?"gold":"blond";
  const gold=id==="gold",distance=strollRange(gold);
  const poses=await poseSets[id],actor=textureCanvas(720,720);
  const preview=document.querySelector("canvas"),c=preview.getContext("2d");
  const base=restState();
  let start,frame,emotion;
  function draw(t){
    const {travel,pose}=sampleStroll(t,gold,-1,distance);
    const p=poseAt(t,id,base);
    p.face=sampleEmotion(emotion,t,false,null);
    applyStroll(p,pose,t,gold);
    paintPose(actor,id,poses,p);
    const x=540+(0.5-travel)*distance*402;
    c.clearRect(0,0,1080,440);
    c.fillStyle="#85523b24";c.beginPath();
    c.ellipse(x,401,pose.profile?64:106,9,0,0,Math.PI*2);c.fill();
    c.drawImage(actor,x-201,12,402,402);
  }
  function tick(now){
    const t=Math.min(8000,now-start);
    draw(t);
    if(t<8000)frame=requestAnimationFrame(tick);
  }
  window.replay=()=>{
    cancelAnimationFrame(frame);
    emotion=newEmotion(0,()=>.35,id);
    start=performance.now();tick(start);
  };
  window.replay();
  window.drawWalk=t=>{cancelAnimationFrame(frame);draw(t)};
})().catch(e=>{console.error(e);document.body.textContent="预览加载失败，请关闭后重试。"});
