(async()=>{
const page=textureCanvas(960,640),g=page.getContext('2d');
for(const [row,id] of ['blond','gold'].entries()){
 const poses=await poseSets[id];
 if(poses.faces.filter(Boolean).length!==11)throw Error('faces '+id);
 for(let i=0;i<3;i++){
 const a=textureCanvas(720,720),r=restState();
 if(i===0){r.mouse=true;r.move=0;r.reach=0;r.land=310}
 if(i===1){r.held=[30,36];r.taps=r.held.map(code=>({at:0,code,digit:keyByCode.get(code).digit,hit:115,project:true}))}
 const t=i===1?240:430;
 const s=poseAt(t,id,r),face=newEmotion(0,()=>.5,id);
 if(i===2){
 const carry=carryState(0);
 pickUp(carry,face,0);carryInput(carry,{x:1.2,y:-.2},330);
 for(let n=0;n<=t;n+=10)sampleCarry(carry,face,s,n,true,id==='gold');
 s.standing.amplitude=1;
 }
 s.face=sampleEmotion(face,t,i===2);
 paintPose(a,id,poses,s);
 g.drawImage(a,i*320,row*320,320,320);
 }
}
return page.toDataURL().split(',')[1]
})()
