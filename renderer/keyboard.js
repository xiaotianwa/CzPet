// Layout is defined from the operator's perspective, in key widths.
const keyboard = (() => {
  const caps = [];
  function row(y,x,text,codes) {
    text.split(" ").forEach((entry,i)=>{
      const [label,width,height] = entry.split(":");
      const w = Number(width)||1;
      caps.push({x,y,w,h:Number(height)||1,label,code:codes[i]});
      x += w;
    });
  }
  const range = (n,k)=>Array.from({length:k},(_,i)=>n+i);
  row(0,0,"Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Prt Scr",[1,...range(59,10),87,88,3639,70]);
  row(1,0,"~ 1 2 3 4 5 6 7 8 9 0 - = ←:2",[41,...range(2,13)]);
  row(2,0,"Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",[15,...range(16,12),43]);
  row(3,0,"Caps:1.75 A S D F G H J K L ; ' Enter:2.25",[58,...range(30,11),28]);
  row(4,0,"Shift:2.25 Z X C V B N M , . / Shift:2.75",[42,...range(44,10),54]);
  row(5,0,"Ctrl:1.25 ◆:1.25 Alt:1.25 _:6.25 Alt:1.25 ◆:1.25 Fn:1.25 Ctrl:1.25",[29,3675,56,57,3640,3676,3677,3613]);
  row(1,15.25,"Ins Pos Pg↑",[3666,3655,3657]);
  row(2,15.25,"Del End Pg↓",[3667,3663,3665]);
  row(4,16.25,"↑",[57416]);
  row(5,15.25,"← ↓ →",[57419,57424,57421]);
  row(1,18.5,"Num / × -",[69,3637,55,74]);
  row(2,18.5,"7 8 9 +:1:2",[71,72,73,78]);
  row(3,18.5,"4 5 6",[75,76,77]);
  row(4,18.5,"1 2 3 ↵:1:2",[79,80,81,3612]);
  row(5,18.5,"0:2 .",[82,83]);

  function rect(c,x,y,w,h,r,color,stroke) {
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
    if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  const matrix=gold=>gold?[-.72,.04,-.14,-.72,414,572]:[-.86,.046,-.14,-.9,501,497];
  function point(k,gold) {
    const [a,b,c,d,e,f]=matrix(gold);
    const x=(k.x+k.w/2)*20-.7,y=(k.y+k.h/2)*18-1;
    return {x:a*x+c*y+e,y:b*x+d*y+f};
  }
  // Each row follows physical scan order. Negative = typist's left.
  // 1 index, 2 middle, 3 ring, 4 little, 5 thumb.
  const digits=[
    [-4,-4,-3,-2,-1,-1,1,1,2,3,4,4,4,4,4],
    [-4,-4,-3,-2,-1,-1,1,1,2,3,4,4,4,4],
    [-4,-4,-3,-2,-1,-1,1,1,2,3,4,4,4,4],
    [-4,-4,-3,-2,-1,-1,1,1,2,3,4,4,4],
    [-4,-4,-3,-2,-1,-1,1,1,2,3,4,4],
    [-4,-3,-5,5,5,3,4,4]
  ];
  for(const y of digits.keys()){
    caps.filter(k=>k.y===y && k.x<15).forEach((k,i)=>k.digit=digits[y][i]);
  }
  for(const k of caps.filter(k=>k.x>=15)){
    k.digit=k.code===82?5:1+Math.floor(k.x-(k.x>=18.5?18.5:15.25));
  }
  function draw(c,gold,held) {
    c.save();
    // Rotate the entire switch grid, legends included. Space nearest the user.
    c.transform(...matrix(gold));
    c.lineWidth=2;
    rect(c,-7,-12,464,127,12,"#bc9d99","#603e3b");
    rect(c,-7,-4,464,119,11,"#ffe8dd","#603e3b");
    c.textAlign="center";c.textBaseline="middle";
    caps.forEach(({x,y,w,h,label,code})=>{
      const down = held.includes(code);
      const color = down ? "#ff8aa6" : code===57 || code===1 ? "#ffb7ca" :
        x>=18.5||w>1||y===0 ? "#c7e5ef" : "#fff9ed";
      const a=x*20,b=y*18,W=w*20-1.4,H=h*18-1.5;
      c.lineWidth=1.2;
      rect(c,a,b,W,H,3,"#b29492","#785c58");
      rect(c,a,b+(down?0:3),W,H-2,3,color,"#765659");
      c.font="bold "+(label.length>2?8:11)+"px Arial";
      c.fillStyle="#533e43";
      if(code!==57)c.fillText(label,a+W/2,b+H/2+(down?0:2),W-2);
    });
    c.restore();
  }
  const labels={14:"退格",28:"回车",57:"空格",58:"Caps",70:"ScrLk",3612:"回车",3655:"Home",3675:"Win",3676:"Win",3639:"PrtSc"};
  const byCode=new Map(caps.map(k=>[k.code,k]));
  // Use the finger's contact time and the actual switch centre. The face
  // tilts with the keyboard but the legend reads from the viewer's side.
  function projections(taps,now,gold){
    const result=[];
    for(const t of taps){
      const age=now-t.hit;
      if(!t.project||!(now>=t.hit&&now<t.hit+400))continue;
      const k=byCode.get(t.code),{x,y}=point(k,gold);
      const rise=1-Math.pow(1-Math.min(1,age/150),3);
      const alpha=1-Math.max(0,(age-210)/190)**1.5;
      const label=labels[k.code]||k.label;
      const width=Math.max(32,label.length*9+13,Math.min(100,k.w*26));
      const height=(gold?68:72)*(.12+.86*rise+.08*age/400);
      result.push({x,y,label,width,height,scale:.72+.28*rise,alpha,code:k.code});
    }
    return result.slice(-5);
  }
  function drawProjections(c,keys){
    for(const {x,y,height,width,alpha} of keys){
      c.save();
      c.translate(x,y);
      c.globalAlpha*=alpha;
      const bottom=Math.min(46,width*.33),top=width*.52;
      const beam=c.createLinearGradient(0,4,0,-height);
      beam.addColorStop(0,"#ff72ab26");
      beam.addColorStop(.25,"#ff80bb70");
      beam.addColorStop(.86,"#ffb6d883");
      beam.addColorStop(1,"#ffe3efba");
      c.fillStyle=beam;
      c.shadowColor="#ff68a5a0";c.shadowBlur=12;
      c.beginPath();
      c.moveTo(-bottom,1);c.lineTo(-top,-height);
      c.lineTo(top,-height);c.lineTo(bottom,1);
      c.quadraticCurveTo(0,6,-bottom,1);c.fill();
      c.restore();
    }
    for(const {x,y,label,width,height,scale,alpha,code} of keys){
      c.save();
      c.globalAlpha*=alpha;
      c.translate(x,y-height);
      c.transform(scale,-.054*scale,.17*scale,scale,0,0);
      c.lineWidth=1.55;
      c.shadowColor="#ff76ae";c.shadowBlur=9;
      rect(c,-width/2,-9,width,22,5,"#d8adb1","#70464c");
      c.shadowBlur=0;
      const fill=code===57?"#ffd2e0":code===1||width>32?"#ffe4ea":"#fffaf4";
      rect(c,-width/2,-11,width,21,5,fill,"#674245");
      c.fillStyle="#492b2d";c.textAlign="center";c.textBaseline="middle";
      c.font='bold '+(label.length>2?14:16)+'px "Segoe UI","Microsoft YaHei UI",sans-serif';
      c.fillText(label,0,-1,width-6);
      c.restore();
    }
  }
  return {caps,draw,point,projections,drawProjections};
})();
if(typeof module!=="undefined") module.exports=keyboard;
