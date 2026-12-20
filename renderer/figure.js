// Camera-space bind poses. A single continuous surface covers both shoulders,
// the chest, cuffs and hands. The device and seat are separate depth layers.
const shapes={
  blond:[
    "M257 287 Q204 287 178 314 L131 364 Q116 385 132 412 L176 412 Q182 427 199 425 Q213 438 223 425 Q237 428 237 418 Q247 422 242 403 L225 388 L207 374 Q209 322 227 310 L291 310 Q315 325 313 351 L316 384 L333 404 Q328 422 354 411 Q358 433 372 425 Q386 429 391 422 Q405 422 401 403 L400 389 Q400 374 372 354 L326 309 Q299 289 257 287Z",
    "M232 287 Q204 288 167 327 L111 371 Q105 377 101 388 L91 400 Q86 406 72 410 Q44 419 43 449 Q47 451 50 447 Q52 458 63 452 Q69 462 80 451 Q94 430 105 444 Q96 463 108 463 Q120 463 127 445 L127 426 Q126 416 151 414 L173 412 L208 369 Q216 360 217 336 Q222 318 237 307 L299 307 Q320 321 321 350 L325 377 L341 398 Q337 418 353 411 Q367 397 365 415 Q371 427 383 420 Q394 427 398 416 Q412 420 410 392 Q412 373 390 358 L336 311 Q310 285 290 286Z"
  ],
  gold:[
    "M120 331 L94 403 Q65 469 103 490 Q104 512 116 528 Q125 536 128 520 Q145 547 149 521 Q172 552 168 509 Q189 523 180 498 Q161 470 145 465 L126 446 L135 365 L302 365 L301 387 L315 447 L278 489 Q266 509 294 502 Q293 521 310 510 Q324 524 332 511 Q347 520 350 485 Q368 462 358 437 L308 331Z",
    "M118 332 Q100 371 82 443 L72 460 Q43 467 33 508 Q26 535 42 527 Q51 550 65 512 L76 510 Q74 565 96 536 L103 520 Q118 543 125 508 L130 469 L135 365 L302 365 L301 389 L312 445 L281 488 Q267 509 291 501 Q291 518 308 510 Q321 523 331 510 Q347 514 350 485 Q364 460 353 437 L305 332Z"
  ]
};
function textureCanvas(w,h){
  const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
function loadFigure(img,id){
  const gold=id==="gold",w=img.width/3,h=img.height/2;
  const cells=[0,4].map(n=>{
    const cell=textureCanvas(w,h),c=cell.getContext("2d");
    c.drawImage(img,n%3*w,Math.floor(n/3)*h,w,h,0,0,w,h);
    return cell;
  });
  const back=textureCanvas(w,h),c=back.getContext("2d");
  // Reconstruct only the occluded upholstery and shirt behind the forearms.
  const top=gold?346:290,bottom=gold?540:443;
  const chair=c.createLinearGradient(0,top,0,bottom);
  chair.addColorStop(0,"#e99bab");chair.addColorStop(1,"#aa5465");
  c.fillStyle=chair;
  c.beginPath();c.roundRect(gold?68:114,top,gold?288:271,bottom-top,42);c.fill();
  const cloth=c.createLinearGradient(gold?112:190,0,gold?320:330,0);
  (gold?["#c5791c","#f9b843","#ffcf64","#de841e"]:["#d99f71","#fff3dc","#fff6e6","#e9bd98"])
    .forEach((color,i)=>cloth.addColorStop(i/3,color));
  c.fillStyle=cloth;
  c.beginPath();c.roundRect(gold?112:190,top,gold?208:140,bottom-top,34);c.fill();
  c.save();
  c.clip(new Path2D(gold?
    "M0 0H418V345H306L301 389L314 444L277 492L273 499L192 502L158 461L133 437L136 389L118 345H0Z":
    "M0 0H512V355L386 355L328 307L296 299L311 329L315 394L327 402L252 405L220 371L211 366L211 337L227 310L206 300L178 313L130 361L110 367L0 350Z"));
  c.drawImage(cells[0],0,0);c.restore();
  if(!gold){
    // Roll the upholstery around the seat edge below the original backrest.
    const rim=new Path2D("M99 343 Q129 389 112 397 Q106 415 146 430 L361 430 Q396 409 382 386 L395 337");
    c.strokeStyle="#572833";c.lineWidth=3;c.stroke(rim);
    const fill=c.createLinearGradient(0,339,0,422);
    fill.addColorStop(0,"#efabb500");fill.addColorStop(.53,"#da8899");fill.addColorStop(1,"#904254");
    c.fillStyle=fill;
    c.fill(new Path2D("M99 336 L128 334 L199 299 L202 373 L186 420 L122 420Z M394 337 L378 339 L311 305 L319 378 L328 418 L381 410Z"));
  }
  if(gold){
    const pixels=c.getImageData(0,0,w,345),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      const y=Math.floor(i/(4*w)),x=i/4%w;
      // Preserve the black spectacle arms and the whites of the eyes.
      if(y<105||x<132||x>295){
        const chroma=data[i]-data[i+2];
        const coverage=Math.max((chroma-5)/21,(188-data[i+1])/42);
        data[i+3]*=clamp(coverage,0,1);
      }
    }
    c.putImageData(pixels,0,0);
  }
  const front=cells.map((cell,i)=>{
    const plate=textureCanvas(w,h),ctx=plate.getContext("2d");
    ctx.clip(new Path2D(shapes[id][i]));
    ctx.drawImage(cell,0,0);
    return plate;
  });
  return {back,front,...seatedLayers(back,gold)};
}

// Project the two-link rig with a depth buffer. The hand is carried as a
// unit by the wrist. Individual digits curl only within the drawn knuckles.
const bind={
  blond:[
    [[207,424,229,215,196,182,239],[368,420,346,363,380,394,337]],
    [[78,446,75,59,49,43,110],[373,419,352,369,384,397,344]]
  ],
  gold:[
    [[143,528,162,141,120,110,180],[317,512,301,319,337,346,280]],
    [[65,532,86,55,42,36,115],[317,509,299,319,336,345,282]]
  ]
};
function projection(id,s){
  const gold=id==="gold",right=s.hands[0];
  const mouse=+(right.grip>.035 && right.x<(gold?125:145));
  const follow=phase((gold?240:300)-right.x,gold?180:235);
  const x=(gold?68:67)+mix(s.shift*.38,gold?-21:-44,follow)+(s.gesture?.bodyX||0);
  const y=s.dip*.55+(s.face?.lift||0)+(s.gesture?.bodyY||0);
  const parts=s.hands.map((hand,j)=>{
    const [mx,my,...knuckles]=bind[id][mouse][j];
    const side=j?-1:1,grip=mouse&&!j;
    const down=hand.tips.map(t=>t.press||0);
    const active=down.indexOf(Math.max(...down));
    const force=down[active];
    const tip=hand.tips[active];
    let tx=hand.x,ty=hand.y+(gold?48:49);
    const neutral=home(gold,side);
    const ready=1-phase(dist(hand,neutral),32);
    tx-=ready*(j?follow*29+3:gold?10:14)*(1-force);
    if(grip){
      tx=hand.x+(gold?0:1);
      ty=hand.y+42;
    }else{
      const weight=phase(force,.98);
      tx=mix(tx,tip.x+mx-knuckles[active],weight);
      const baseline=gold?(j?[1,4,0,-4,-10]:[6,4,0,-1,-18]):(j?[-3,6,6,1,-4]:[1,7,1,-4,-10]);
      ty=mix(ty,tip.y-baseline[active]-6,weight);
    }
    const shiftX=tx-mx-x,shiftY=ty-my-y;
    const elbow=hand.arm.elbow;
    const ex=gold?(j?335:101):(j?363:158);
    const ey=gold?448:380;
    const bendX=clamp(elbow.x-x-ex-shiftX*.5,-18,18);
    const bendY=clamp(elbow.y-y-ey-shiftY*.5,-15,15);
    const swing=clamp(-side*shiftX/(gold?100:111),0,1);
    const curl=knuckles.map((k,i)=>{
      if(grip)return (i===0?6*(s.press[1]||0)+5*s.wheel:i===1?5*(s.press[2]||0):0);
      return clamp(hand.tips[i].y-hand.y-spread[i][1]*(gold?.88:1),-7,6);
    });
    return {mx,my,knuckles,shiftX,shiftY,bendX,bendY,curl,side,grip,swing,
      elbowZ:elbow.z,wristZ:hand.arm.wrist.z};
  });
  return {x,y,mouse,parts,twist:s.gesture?.twist||0};
}
function seatedMesh(img,gold){
  const start=gold?320:280,stop=gold?570:478,step=3;
  const cols=Math.floor(img.width/step),rows=Math.floor((stop-start)/step);
  const verts=new Float32Array(cols*rows*5),indices=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*cols+i;
    verts[5*a+3]=i*step/img.width;verts[5*a+4]=(start+j*step)/img.height;
    if(i&&j)indices.push(a-cols-1,a-cols,a,a-cols-1,a,a-1);
  }
  return {verts,indices:new Uint16Array(indices)};
}
function projectSeated(img,gold,rig,verts){
  const size=gold?580:540;
  for(let k=0;k<verts.length;k+=5){
    const a=verts[k+3]*img.width,b=verts[k+4]*img.height;
    const part=rig.parts[+(a>(gold?215:263))];
    const {mx,my,knuckles,shiftX,shiftY,bendX,bendY,curl,elbowZ,wristZ}=part;
    const top=gold?352:303;
    const along=(b-top)/(my-top-30);
    const axis=(.54*(b-309)+.46*(211-a))/111;
    const t=clamp(part.grip&&!gold?axis:along,0,1);
    const w=ease(t),mid=4*w*(1-w);
    let dx=w*shiftX+mid*bendX*.48;
    let dy=w*shiftY+mid*bendY*.48;
    // Preserve sleeve thickness when its centreline swings sideways.
    const origin=part.side>0?(gold?127:208):(gold?305:313);
    const centre=mix(origin,mx,t);
    const across=clamp(a-centre,-42,42);
    if(part.grip&&!gold){
      dy+=mid*clamp((a-159)*.24,-8,11);
    }else{
      const turn=part.side*part.swing;
      dy+=mid*across*turn*.53;
      dx+=mid*across*Math.abs(turn)*.16;
    }
    if(b>my-34){
      let offset=0;
      for(let i=0;i<5;i++){
        const q=clamp(1-Math.abs(a-knuckles[i])/16,0,1);
        offset+=ease(q)*curl[i];
      }
      dy+=offset*phase(b-my+34,31);
    }
    if(rig.twist&&part.side===1&&!part.grip){
      const angle=part.side*rig.twist*phase(b-my+66,39);
      const cos=Math.cos(angle)-1,sin=Math.sin(angle);
      dx+=cos*(a-mx)-sin*(b-my+26);
      dy+=sin*(a-mx)+cos*(b-my+26);
    }
    const z=mix(0,wristZ,w)+mid*(elbowZ-wristZ*.5)+Math.max(0,b-my+30);
    verts[k]=2*(a+rig.x+dx+(gold?59:16))/size-1;
    verts[k+1]=1-2*(b+rig.y+dy+(gold?-23:7))/size;
    verts[k+2]=-z/240;
  }
}

const softwareMeshes=new WeakMap();
function softwareSeated(img,gold,rig){
  if(!softwareMeshes.has(img))softwareMeshes.set(img,seatedMesh(img,gold));
  const mesh=softwareMeshes.get(img);
  projectSeated(img,gold,rig,mesh.verts);
  return softwareSurface(mesh,img);
}

function createSurface(){
  const canvas=textureCanvas(760,760);
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const program=gl.createProgram();
  function compile(type,code){
    const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 uv;
    out vec2 st;
    void main(){ st=uv; gl_Position=vec4(position,1.); }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D source;
    in vec2 st;
    out vec4 color;
    void main(){ color=texture(source,st); if(color.a<0.01)discard; }`);
  gl.linkProgram(program);gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const cache=new WeakMap();
  const vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  function setup(img,gold,mesh){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    if(mesh)return {verts:mesh.verts,indices:mesh.indices,tex};
    return {...seatedMesh(img,gold),tex};

  }
  return function draw(img,gold,rig){
    if(!cache.has(img))cache.set(img,setup(img,gold,rig.mesh));
    const {verts,indices,tex}=cache.get(img);
    if(!rig.mesh)projectSeated(img,gold,rig,verts);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.bufferData(gl.ARRAY_BUFFER,verts,gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    return canvas;
  };
}
let drawSurface;
