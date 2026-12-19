// Registered features of the approved expression sheets, in source pixels.
// Left lens interior, right lens interior, mouth centre and sample size.
const blondMarks=[
  null,null,
  [[471,255,74,40],[579,250,73,40],[562,309,50,15]],
  [[833,272,69,28],[937,267,71,30],[925,322,40,16]],
  [[1199,255,70,29],[1301,243,71,30],[1287,296,48,20]],
  [[111,590,74,49],[215,585,73,50],[203,659,42,35]],
  [[472,612,70,32],[576,603,73,31],[566,658,49,16]],
  [[834,612,71,43],[939,606,70,41],[926,672,66,30]],
  [[166,394,142,80],[358,384,139,76],[339,528,116,91]],
  [[793,393,141,86],[986,386,138,80],[965,528,92,50]],
  [[164,1029,143,77],[360,1019,137,76],[334,1148,139,83]],
  [[795,1045,141,62],[985,1034,138,63],[976,1153,95,66]],
  [[1198,975,71,33],[1305,962,71,33],[1288,1025,45,24]]
];
// Eyes, mouth and brow registration for the realistic suit.
const goldMarks=[null,null,
  [513,177,582,177,547,253,146],[872,198,944,199,910,274,170],
  [1234,185,1305,177,1279,258,155],[151,533,218,533,187,621,500],
  [513,541,582,539,546,618,514],[874,543,942,542,910,620,510],
  [1236,529,1305,529,1274,615,495],[150,900,219,900,185,979,867],
  [510,902,582,899,547,975,864],[873,905,943,901,909,985,875],
  [1236,902,1306,899,1276,979,871]
];
const faceImages=new Map();
function faceImage(name){
  if(!faceImages.has(name)){
    const img=new Image();img.src="../assets/expressions/"+name+".png";
    faceImages.set(name,img.decode().then(()=>img));
  }
  return faceImages.get(name);
}
// Feather only within the skin. No outer silhouette or frame pixels are replaced.
function feature(c,img,source,target,feather=.7){
  const [x,y,w,h]=target;
  const part=textureCanvas(w,h),p=part.getContext("2d");
  p.drawImage(img,...source,0,0,w,h);
  // Match the warm-lit sheet to the cooler light in the seated portrait.
  const pixel=p.getImageData(0,0,w,h),d=pixel.data;
  for(let i=0;i<d.length;i+=4){
    if(c.canvas.width===340){
      d[i]=d[i]*.97;d[i+1]=d[i+1]*.9;d[i+2]=Math.min(255,d[i+2]+4);
    }else if(d[i]>235&&d[i+1]>194&&d[i+2]>165){
      d[i+1]-=8;d[i+2]-=13;
    }
  }
  p.putImageData(pixel,0,0);
  p.globalCompositeOperation="destination-in";
  p.scale(w/2,h/2);
  const mask=p.createRadialGradient(1,1,0,1,1,1);
  mask.addColorStop(feather,"#fff");mask.addColorStop(1,"#fff0");
  p.fillStyle=mask;p.fillRect(0,0,2,2);
  c.drawImage(part,x-w/2,y-h/2);
}
function blondFace(c,img,n){
  const [left,right,[mx,my,mw,mh]]=blondMarks[n];
  const lens=[
    "M180 219 Q183 210 222 208 Q247 207 247 220 L246 238 Q245 254 206 254 Q182 254 180 219Z",
    "M280 215 Q280 205 309 203 Q342 202 346 211 L340 237 Q338 248 307 248 Q281 248 280 235Z"
  ];
  for(const [i,box] of [left,right].entries()){
    c.save();c.clip(new Path2D(lens[i]));
    c.drawImage(img,...box,i?279:179,i?202:207,69,48);
    c.restore();
  }
  if(n===2)return;
  const w=[0,0,0,43,48,44,48,62,56,47,64,52,46][n];
  const h=[0,0,0,18,20,34,18,28,40,24,36,29,23][n];
  feature(c,img,[mx-mw/2,my-mh/2,mw,mh],[265,268,w,h],.66);
}
function goldFace(c,img,n){
  const [x1,y1,x2,y2,mx,my]=goldMarks[n];
  for(const [i,x,y] of [[0,x1,y1],[1,x2,y2]]){
    feature(c,img,[x-24,y-12,48,25],[i?254:171,205,57,30],.6);
  }
  if(n===2)return;
  const open=n===8||n===5;
  const width=n===10?106:94,height=open?59:49;
  feature(c,img,[mx-width/2,my-height/2,width,height],[212,open?300:296,102,open?59:51],.56);
}
async function buildFaces(id){
  const gold=id==="gold";
  const [base,detail]=await Promise.all(gold?[faceImage("gold")]:
    [faceImage("blond-base"),faceImage("blond-detail")]);
  // The generated face layers outlive the source sheets.
  for(const name of gold?["gold"]:["blond-base","blond-detail"])faceImages.delete(name);
  const layers=[];
  for(let i=2;i<=12;i++){
    const layer=textureCanvas(gold?340:380,gold?350:300);
    const c=layer.getContext("2d");
    if(gold)goldFace(c,base,i);
    else blondFace(c,i>=8&&i<=11?detail:base,i);
    layers[i]=layer;
  }
  return layers;
}

function drawFace(c,gold,poses,rig,face){
  if(!face||!poses.faces)return;
  c.save();c.translate(rig.x,rig.y);
  function draw(n,a){
    if(n<2||a<=0)return;
    c.globalAlpha=a;c.drawImage(poses.faces[n],0,0);
  }
  if(face.mood===1 || face.previous===1){
    c.globalAlpha=face.mood===1?face.blend:1-face.blend;
    gaze(c,gold,poses.back,face.x,face.y);
  }
  draw(face.previous,1-face.blend);
  draw(face.mood,face.blend);
  if(face.blink>0)draw(2,face.blink);
  c.restore();
}

// Keep the eyelid edge fixed and slide the iris within the eye opening.
const eyeOpenings={
  blond:[
    ["M190 231 Q207 203 234 220 Q242 228 232 243 Q209 258 190 231Z",218,231,17.5,19],
    ["M290 218 Q310 195 335 222 Q331 242 308 243 Q288 240 290 218Z",309,226,17,18]
  ],
  gold:[
    ["M157 205 Q173 192 187 210 Q167 212 157 205Z",174,204,6.8,6.5],
    ["M236 209 Q248 192 268 204 Q254 213 236 209Z",250,204,6.8,6.5]
  ]
};
function gaze(c,gold,src,nx,ny){
  if(Math.abs(nx)+Math.abs(ny)<.025)return;
  const dx=nx*(gold?5:7),dy=ny*(gold?2:3.5);
  for(const [path,x,y,rx,ry] of eyeOpenings[gold?"gold":"blond"]){
    c.save();c.clip(new Path2D(path));
    const g=c.createLinearGradient(0,y-ry,0,y+ry);
    g.addColorStop(0,gold?"#704c43":"#786363");
    g.addColorStop(.62,gold?"#e9cfc5":"#fffafa");
    g.addColorStop(1,gold?"#d8b3aa":"#fff5eb");
    c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx+.6,ry+.6,0,0,Math.PI*2);c.fill();
    c.beginPath();c.ellipse(x+dx,y+dy,rx,ry,0,0,Math.PI*2);c.clip();
    c.drawImage(src,dx,dy);c.restore();
  }
}
