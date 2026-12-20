const paths={
 settings:"M3 7h4m4 0h10M3 17h10m4 0h6M7 4h4v6H7zM13 14h4v6h-4z",
 notes:"M5 3h14q2 0 2 2v9l-7 7H5q-2 0-2-2V5q0-2 2-2zM14 21v-7h7M7 8h9M7 12h3",
 shortcuts:"M13 2L4 14h7l-1 8 10-13h-8z",
 basket:"M2 9h20l-3 11H5zM6 9l4-6m4 0 4 6m-8 4v3m4-3v3",
 snip:"M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M8 9h8v6H8z",
 phrases:"M6 18H5q-2 0-2-2V6q0-2 2-2h14q2 0 2 2v10q0 2-2 2h-8l-5 4zM7 9h10M7 13h6",
 tea:"M5 8h14l-2 13H7zM3 8h18M15 8l2-6h3M10 16h.1M14 17h.1M13 13h.1",
 corn:"M5 16C4 9 14-1 20 4c5 5-4 16-11 15M4 21q-2-6 0-10l5 6 6 3q-6 2-11 1M10 7l7 7m-3-10 6 6M9 14l9-9",
 back:"M15 5l-7 7 7 7",next:"M9 5l7 7-7 7",quick:"M12 4v16M4 12h16"
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const $=s=>document.querySelector(s);
const home=$("#home"),list=$("#list");
function showList(open){
  home.hidden=open;list.hidden=!open;
  if(open)$("#items").scrollTop=0;
}
document.onclick=e=>{
  const b=e.target.closest("button");
  if(!b){if(!e.target.closest("main"))native("run","dismiss");return}
  const action=b.dataset.do;
  if(action==="shortcuts"&&$("#items").childElementCount)showList(true);
  else if(action==="back")showList(false);
  else native("run",action==="shortcuts"?"quick":action);
};
document.onkeydown=e=>{
  if(e.key==="Escape"||e.key==="ArrowLeft"&&!list.hidden){
    if(list.hidden)native("run","dismiss");else showList(false);
  }else if(["ArrowDown","ArrowUp","ArrowLeft","ArrowRight"].includes(e.key)){
    e.preventDefault();
    const buttons=Array.from(document.querySelectorAll("button")).filter(b=>b.offsetWidth);
    const i=buttons.indexOf(document.activeElement);
    if(e.key==="ArrowRight"&&buttons[i]?.dataset.do==="shortcuts")return buttons[i].click();
    buttons[(i+(["ArrowUp","ArrowLeft"].includes(e.key)?-1:1)+buttons.length)%buttons.length].focus();
  }
};
async function refreshPopup(){
  const {theme,size,titles}=await native("open"),gold=theme==="gold";
  showList(false);
  document.body.classList.toggle("gold",gold);
  $("img").src="../assets/characters/"+theme+"-front.png";
  $("b").textContent=gold?"玉米肠泽泽":"小泽";
  for(const b of document.querySelectorAll("button[data-do]:not(.sizes button,#items button)")){
    const key=b.dataset.do;
    b.innerHTML=key==="feed"?icon(gold?"corn":"tea")+(gold?"投喂玉米":"投喂奶茶"):
      icon(key)+b.textContent+(key==="shortcuts"?icon("next"):"");
  }
  $(".sizes").replaceChildren();
  for(const n of [...new Set([50,66,80,100,118,size])].sort((a,b)=>a-b)){
    const b=document.createElement("button");b.textContent=n+"%";b.dataset.do=n;
    b.title="桌宠大小 "+n+"%";b.setAttribute("aria-pressed",n===size);
    $(".sizes").append(b);
  }
  $("#items").replaceChildren();
  titles.forEach((name,i)=>{
    const b=document.createElement("button");b.dataset.do="launch-"+i;
    b.innerHTML=icon("shortcuts")+"<span></span>";
    b.lastChild.textContent=b.title=name;$("#items").append(b);
  });
  await $("img").decode().catch(()=>{});
  await native("ready");
}
refreshPopup();
