// Side-view skin, in the native coordinates of the character sheets.
// The torso, shoulder, sleeve and hand stay on one continuous surface.
async function loadProfile(id){
  const gold=id==="gold",img=new Image();
  img.src="../assets/characters/"+id+"-side.png";
  await img.decode();
  const w=img.width,h=img.height,skin=textureCanvas(3*w,h),g=skin.getContext("2d");
  const outline=gold?
    "M300 81L304 63Q276 19 293 23L322 10Q353 7 362 20L380 39L359 69L364 85Q482 119 503 263L518 298L513 333Q560 301 532 414C605 511 508 464 537 535Q538 547 525 555Q536 575 523 586C504 611 530 648 483 668C431 750 569 792 514 960Q482 1045 363 1075Q273 1090 184 1060C57 998 60 901 94 812C129 680 135 570 112 446Q49 147 300 81Z":
    "M110 0H432Q512 46 504 171Q510 320 429 371V655L363 655Q360 712 307 701L303 654L110 650Z";
  const leg=gold?
    "M184 1034Q276 1015 367 1037Q336 1133 327 1205Q420 1199 417 1274Q414 1294 202 1279Q193 1272 203 1216Q208 1140 180 1049Z":
    "M251 637H395L410 783L446 1007H180L228 748Z";
  for(let i=0;i<3;i++){
    g.save();g.translate(i*w,0);g.clip(new Path2D(i?leg:outline));
    g.drawImage(img,0,0);
    if(i&&!gold){
      // The sleeve overlaps the trouser fabric in the bind pose.
      g.drawImage(img,333,707,56,61,304,643,57,61);
    }
    if(i===2){g.globalCompositeOperation="source-atop";g.fillStyle="#3018294d";g.fillRect(0,0,w,h)}
    g.restore();
  }
  const hip=gold?1050:644,ankle=gold?1206:925,axis=gold?290:331;
  const points=[],indices=[];
  for(const layer of [2,1,0]){
    const start=layer?hip-16:0,end=layer?h:hip+(gold?45:65);
    const cols=33,rows=Math.ceil((end-start)/12);
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      const x=i*w/(cols-1),y=start+j*(end-start)/rows,n=points.length;
      const f=Math.max(0,Math.min(1,(y-hip)/(ankle-hip)));
      const arm=Math.max(0,Math.min(1,(y-(gold?660:440))/(gold?327:215)))*
        Math.max(0,Math.min(1,((gold?235:132)-Math.abs(x-(gold?263:341)))/(gold?147:82)));
      points.push({x,y,layer,f,arm});
      if(i&&j)indices.push(n-cols-1,n-cols,n,n-cols-1,n,n-1);
    }
  }
  const verts=new Float32Array(points.length*5);
  points.forEach(({x,y,layer},i)=>{verts[i*5+3]=(x/w+layer)/3;verts[i*5+4]=y/h});
  return {skin,mesh:{points,verts,indices:new Uint16Array(indices)},hip,axis};
}

function paintProfile(c,gold,{skin,mesh,hip,axis},p){
  const h=skin.height,scale=.836/h,sign=gold?1:-1;
  const bob=p.stride*(gold?8:11)*Math.sin(p.walk)**2;
  const swing=p.stride*Math.cos(p.walk-.18);
  const feet=[strollFoot(p,0),strollFoot(p,1)];
  const {points,verts}=mesh;
  for(let i=0;i<points.length;i++){
    const {x,y,layer,f,arm}=points[i];
    let u=sign*(x-axis),v=y-bob;
    // Round the cropped back of the hair at both viewing angles.
    if(!gold&&y<380&&x>407)u+=Math.pow((x-407)/98,2)*(9+.0019*(y-192)**2);
    if(layer){
      const foot=feet[layer-1],bend=foot.lift*Math.sin(Math.PI*f);
      u+=foot.x*f/scale+bend*(gold?22:44);
      v+=bob*f-foot.lift*(gold?29:46)*f-6*(layer-1);
      v+=foot.lift*f*f*sign*(x-axis)*.075*Math.cos(p.walk%Math.PI);
    }else{
      u+=arm*swing*(gold?39:25)+(hip-y)*.018*p.stride;
      v-=arm*swing*swing*4;
    }
    verts[5*i]=2*scale*p.turn*u*(.85+.15*p.pivot);
    verts[5*i+1]=1-2*(.138+scale*v);
    verts[5*i+2]=layer*.1;
  }
  if(drawSurface===undefined)drawSurface=createSurface();
  const frame=drawSurface?drawSurface(skin,gold,{mesh}):softwareSurface(mesh,skin);
  c.drawImage(frame,0,0,c.canvas.width,c.canvas.height);
}
