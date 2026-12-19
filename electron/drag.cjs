// All coordinates are in Electron desktop DIP, including negative monitor origins.
function fitBounds(rect,area){
  const fit=(value,min,span,size)=>Math.round(Math.max(min,Math.min(value,min+span-size)));
  return {...rect,x:fit(rect.x,area.x,area.width,rect.width),
    y:fit(rect.y,area.y,area.height,rect.height)};
}
function beginDrag(bounds,point,time){
  return {bounds,point,active:false,last:bounds,time};
}
function moveDrag(d,point,area,time){
  const dx=point.x-d.point.x,dy=point.y-d.point.y;
  const start=!d.active;
  if(start&&Math.hypot(dx,dy)<5)return null;
  d.active=true;
  const {bounds,last}=d;
  const next=fitBounds({...bounds,x:bounds.x+dx,y:bounds.y+dy},area);
  const dt=Math.max(time-d.time,8);
  const velocity={x:(next.x-last.x)/dt,y:(next.y-last.y)/dt};
  d.time=time;
  d.last=next;
  return {start,next,velocity,changed:next.x!==last.x||next.y!==last.y};
}
function petSize(value){
  const scale=Math.max(.5,Math.min(1.18,Number(value)||.66));
  const width=Math.round(320*scale);
  return {scale,width,height:width};
}
module.exports={beginDrag,moveDrag,fitBounds,petSize};
