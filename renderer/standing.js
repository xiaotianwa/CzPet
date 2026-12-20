// Standing rig. Coordinates refer to the two full-length portraits.
// The curves follow the inner sleeves from the armpits to below the hands.
const standingBind={
  blond:{
    axis:341,neck:396,split:477,crotch:706,
    shoulder:[[278,448],[406,448]],elbow:[[230,556],[455,556]],
    wrist:[[218,641],[465,641]],hip:[[291,653],[395,653]],
    knee:[[275,804],[414,804]],ankle:[[267,923],[421,923]],
    edges:[[0,278,406],[477,278,411],[523,273,420],[558,264,426],
      [597,247,441],[620,251,435],[643,249,438],[689,241,445],[701,239,448],[711,237,449]]
  },
  gold:{
    axis:294,neck:657,split:762,crotch:1078,
    shoulder:[[133,688],[459,688]],elbow:[[66,851],[524,851]],
    wrist:[[60,959],[529,959]],hip:[[182,1015],[408,1015]],
    knee:[[192,1116],[396,1116]],ankle:[[193,1216],[397,1216]],
    edges:[[0,120,470],[762,116,471],[822,104,484],[879,96,490],
      [921,96,492],[982,104,485],[1010,109,483],[1057,113,481]]
  }
};

// Each joint maps bind-space points through a rotation about its parented
// pivot. Pitch moves the limb towards the viewer, roll swings it sideways.
function joint(parent,[x,y],roll,pitch=0){
  const cs=Math.cos(roll),sn=Math.sin(roll),c=Math.cos(pitch),s=Math.sin(pitch);
  const m=[];
  for(let i=0;i<12;i+=4){
    const a=parent[i],b=parent[i+1],d=parent[i+2];
    const u=a*cs+b*sn,v=-a*sn+b*cs;
    m.push(u,v*c+d*s,d*c-v*s,parent[i+3]+(a-u)*x+(b-v*c-d*s)*y);
  }
  return m;
}

function standingBones(b,p){
  const {t,lean,lag,energy,pluck,amplitude=1}=p;
  const root=[1,0,0,0,0,1,0,0,0,0,1,0];
  if(p.walk!==undefined){
    const gold=b===standingBind.gold;
    const body=joint(root,[b.axis,b.neck],p.angle*.44);
    const bones=[root,body];
    for(let i=0;i<2;i++){
      const side=i?1:-1, beat=p.walk+i*Math.PI;
      const step=Math.sin(beat)*p.stride, lift=Math.max(0,Math.sin(beat-.45))*p.stride;
      const upper=joint(body,b.shoulder[i],-side*.07+step*.135,-step*.34);
      const arm=joint(upper,b.elbow[i],-side*.06,.17+.13*lift);
      const hand=joint(arm,b.wrist[i],step*.11);
      const thigh=joint(body,b.hip[i],-.22*step,(gold?.58:.39)*lift+p.sit*.63);
      const shin=joint(thigh,b.knee[i],.08*step,-.86*lift-.89*p.sit);
      bones.push(upper,arm,hand,thigh,shin,joint(shin,b.ankle[i],step*.12,.24*lift));
    }
    return bones;
  }
  const sway=amplitude*(.035*Math.sin(t*3.7)+.095*lean-.032*lag);
  const body=joint(root,[b.axis,b.neck],sway);
  const bones=[root,body];
  for(let i=0;i<2;i++){
    const dir=i?1:-1;
    const phase=t*4.8+.5*Math.sin(t*1.9)+dir*Math.PI/2;
    const wave=Math.sin(phase),trail=Math.sin(phase-.65);
    const lift=.5+.5*wave;
    const reach=amplitude*(.17+.085*wave+pluck*.33+energy*(.125+.095*wave))*(b===standingBind.gold?.82:1);
    const upper=joint(body,b.shoulder[i],-dir*reach+.11*lean-.055*lag,.12+.14*lift);
    const fore=joint(upper,b.elbow[i],-dir*(.10+.12*trail)+.13*lag,
      .14+.23*lift+.24*pluck+.15*energy);
    const hand=joint(fore,b.wrist[i],dir*.13*Math.sin(phase-1.1));
    const kick=.5-.5*Math.sin(phase-.45);
    const thigh=joint(body,b.hip[i],-dir*amplitude*(.095+.14*kick+.10*pluck)+.12*lag,
      .08+kick*(.36+.24*energy));
    const shin=joint(thigh,b.knee[i],dir*.12*trail+.09*lean,
      -.12-(1-kick)*(.63+.34*energy)-.21*pluck);
    const foot=joint(shin,b.ankle[i],dir*(.04+.16*wave),.16*Math.sin(phase-1.2));
    bones.push(upper,fore,hand,thigh,shin,foot);
  }
  return bones;
}

function limbEdges(b,y){
  const k=b.edges.findIndex(row=>row[0]>=y);
  if(k<1)return k===0?b.edges[0]:b.edges.at(-1);
  const a=b.edges[k-1],v=b.edges[k],f=(y-a[0])/(v[0]-a[0]);
  return [y,a[1]+(v[1]-a[1])*f,a[2]+(v[2]-a[2])*f];
}


// One indexed surface, following the contours where the arms meet the shirt.
// Weights taper at the shoulders and hips. Only the inner contours below
// the armpits and crotch can open when the joints move apart.
function buildStandingMesh(id,w,h){
  const b=standingBind[id],points=[],indices=[];
  const ramp=(a,d,x)=>{const f=Math.max(0,Math.min(1,(x-a)/d));return f*f*(3-2*f)};
  const bottom=b.edges.at(-1)[0];
  for(let strip=0;strip<4;strip++){
    const i=+(strip>=2),outer=strip===0||strip===3;
    const first=2+i*6;
    const cols=17;
    const levels=[0,b.neck-24,b.split,b.crotch,h,...b.edges.map(row=>row[0])];
    for(let y=b.neck-16;y<h;y+=8)levels.push(y);
    let row=0;
    const rows=[...new Set(levels)].sort((a,b)=>a-b);
    if(outer)rows.splice(rows.indexOf(bottom),0,bottom);
    for(const [index,y] of rows.entries()){
      const belowHand=outer&&y===bottom&&rows[index-1]===bottom;
      if(belowHand)row=0;
      const [,l,r]=limbEdges(b,y);
      const edge=i?r:l;
      const middle=b.axis+(id==="blond"?3*ramp(660,50,y):0);
      const stops=[0,l,middle,r,w];
      for(let j=0;j<cols;j++){
        const x=stops[strip]+(stops[strip+1]-stops[strip])*j/(cols-1);
        const n=points.length;
        const arm=outer&&y<=bottom&&!belowHand;
        const weights=[];
        function weight(k,v){if(v>0)weights.push([k,v])}
        const spine=ramp(b.neck-15,52,y);
        const branch=arm?b.shoulder[i]:b.hip[i];
        const spread=arm?Math.abs(x-edge):Math.abs(x-middle);
        const fork=arm?b.split:b.crotch;
        const start=branch[1]-(arm?24:28);
        const attach=arm?ramp(fork,58,y+1.12*spread):ramp(fork,36,y+spread);
        const blend=ramp(start,fork-start+20,y)*attach;
        const active=spine*blend;
        weight(0,1-spine);
        weight(1,spine-active);
        const k=arm?first:first+3;
        const bend=ramp((arm?b.elbow:b.knee)[i][1]-34,68,y);
        const end=ramp((arm?b.wrist:b.ankle)[i][1]-18,36,y);
        weight(k,active*(1-bend));
        weight(k+1,active*bend*(1-end));
        weight(k+2,active*end);
        points.push({x,y,weights});
        if(row&&j)
          indices.push(n-cols-1,n-cols,n,n-cols-1,n,n-1);
      }
      row++;

    }
  }
  const verts=new Float32Array(points.length*5);
  points.forEach(({x,y},n)=>{verts[5*n+3]=x/w;verts[5*n+4]=y/h});
  return {points,verts,indices:new Uint16Array(indices),bind:b};
}

const standingHeight=.74;
function projectStanding(mesh,p,h){
  const {bind,verts,points}=mesh;
  const bones=standingBones(bind,p);
  const scale=(p.height??standingHeight)/h, pivot=.19*h;
  const cs=Math.cos(p.angle),sn=Math.sin(p.angle);
  for(let i=0;i<points.length;i++){
    const {x,y,weights}=points[i];
    let u=0,v=0,z=0;
    for(const [j,f] of weights){
      const m=bones[j];
      u+=f*(m[0]*x+m[1]*y+m[3]);
      v+=f*(m[4]*x+m[5]*y+m[7]);
      z+=f*(m[8]*x+m[9]*y+m[11]);
    }
    u-=bind.axis;v-=pivot;
    verts[5*i]=2*(scale*(cs*u-sn*v)+(p.offset||0));
    verts[5*i+1]=1-2*(p.top+scale*(pivot+sn*u+cs*v));
    verts[5*i+2]=-z/h;
  }
}


// When WebGL is unavailable use the same projected joints and depth order.
// Buffers are allocated only on the first software-rendered frame.
function softwareSurface(mesh,img){
  const size=512,half=size/2;
  if(!mesh.cpu){
    const canvas=textureCanvas(size,size);
    const image=canvas.getContext("2d").createImageData(size,size);
    const data=img.getContext("2d").getImageData(0,0,img.width,img.height);
    mesh.cpu={canvas,image,source:new Uint32Array(data.data.buffer),
      pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(size*size)};
  }
  const {canvas,image,source,pixels,depth}=mesh.cpu;
  pixels.fill(0);depth.fill(1);
  const {indices,verts:v}=mesh;
  for(let k=0;k<indices.length;k+=3){
    const a=5*indices[k],b=5*indices[k+1],c=5*indices[k+2];
    const x0=(1+v[a])*half-.5,y0=(1-v[a+1])*half-.5;
    const bx=(v[b]-v[a])*half,by=(v[a+1]-v[b+1])*half;
    const cx=(v[c]-v[a])*half,cy=(v[a+1]-v[c+1])*half;
    const det=bx*cy-cx*by;
    if(Math.abs(det)<1e-6)continue;
    const l=Math.max(0,Math.ceil(x0+Math.min(0,bx,cx)));
    const r=Math.min(size-1,Math.floor(x0+Math.max(0,bx,cx)));
    const t=Math.max(0,Math.ceil(y0+Math.min(0,by,cy)));
    const bottom=Math.min(size-1,Math.floor(y0+Math.max(0,by,cy)));
    for(let y=t;y<=bottom;y++)for(let x=l;x<=r;x++){
      const wb=((x-x0)*cy-(y-y0)*cx)/det;
      const wc=((y-y0)*bx-(x-x0)*by)/det;
      const wa=1-wb-wc;
      if(Math.min(wa,wb,wc)<-1e-6)continue;
      const n=y*size+x,z=wa*v[a+2]+wb*v[b+2]+wc*v[c+2];
      if(z>depth[n])continue;
      const u=Math.floor((wa*v[a+3]+wb*v[b+3]+wc*v[c+3])*img.width);
      const row=Math.floor((wa*v[a+4]+wb*v[b+4]+wc*v[c+4])*img.height);
      const color=source[row*img.width+u];
      if((color>>>24)<3)continue;
      depth[n]=z;pixels[n]=color;
    }
  }
  canvas.getContext("2d").putImageData(image,0,0);
  return canvas;
}

