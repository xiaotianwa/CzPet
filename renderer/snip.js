'use strict';
const canvas=document.querySelector('canvas'),box=document.querySelector('#box'),tip=document.querySelector('#tip'),body=document.body;
let start=null,busy=false,zoom=1,pinned=false,fold=false;
native('theme').then(t=>body.dataset.theme=t);
const point=e=>({x:Math.max(0,Math.min(innerWidth,e.clientX)),y:Math.max(0,Math.min(innerHeight,e.clientY))});
function area(e){
  const {x,y}=point(e);
  return {left:Math.min(start.x,x),top:Math.min(start.y,y),width:Math.abs(x-start.x),height:Math.abs(y-start.y)};
}
const resize=(dx=0,dy=0)=>native('resize',{dx,dy,
  width:Math.round(fold?134*devicePixelRatio:canvas.width*zoom),
  height:Math.round(fold?34*devicePixelRatio:canvas.height*zoom)});
window.onpointerdown=e=>{
  if(e.button||busy||e.target.closest('button'))return;
  start=point(e);body.setPointerCapture(e.pointerId);
};
window.onpointermove=e=>{
  if(!start)return;
  const r=area(e);
  if(pinned){
    if(r.width+r.height>4){start=null;body.releasePointerCapture(e.pointerId);native('move')}
    return;
  }
  for(const [k,v] of Object.entries(r))box.style[k]=v+'px';
  body.className='selecting';
};
window.onpointercancel=()=>{start=null;if(!pinned)body.className=''};
window.onpointerup=async e=>{
  if(!start||e.button)return;
  const r=area(e);start=null;
  if(pinned||busy)return;
  if(Math.min(r.width,r.height)<16){body.className='';tip.textContent='请框选稍大一点的区域 · Esc 取消';return}
  busy=true;
  try{
    const d=devicePixelRatio,x=Math.round(d*r.left),y=Math.round(d*r.top);
    const width=Math.round(d*(r.left+r.width))-x,height=Math.round(d*(r.top+r.height))-y;
    const data=await window.__TAURI__.core.invoke('pixels',{x,y,width,height});
    canvas.width=width;canvas.height=height;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0);
    pinned=true;body.className='pinned';canvas.title='拖动移动 · 滚轮缩放 · 双击收起 · Esc 关闭';
    await resize(x,y);
  }catch(err){body.className='';tip.textContent=String(err);if(pinned)native('close')}
  finally{busy=false}
};
window.onwheel=e=>{
  e.preventDefault();if(!pinned||fold||!e.deltaY)return;
  const max=Math.min(5,screen.availWidth*devicePixelRatio/canvas.width,screen.availHeight*devicePixelRatio/canvas.height);
  const min=Math.min(1,32*devicePixelRatio/Math.min(canvas.width,canvas.height));
  zoom=Math.min(max,Math.max(min,zoom*(e.deltaY>0?1/1.12:1.12)));resize();
};
window.ondblclick=e=>{
  if(!pinned||e.target.closest('button'))return;
  fold=!fold;body.classList.toggle('fold',fold);resize();
};
document.querySelector('button').onclick=()=>native('close');
window.onkeydown=e=>{if(e.key==='Escape')native('close')};
window.oncontextmenu=()=>{if(!pinned)native('close')};

