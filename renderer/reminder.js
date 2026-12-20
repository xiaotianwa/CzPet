const data=new URLSearchParams(location.search);
const kind=data.get("kind");
const standing=kind==="stand";
document.body.dataset.theme=data.get("theme");
document.body.dataset.side=data.get("side");
document.querySelector("img").src=standing?"stand.svg":"water.svg";
document.querySelector("strong").textContent=kind==="both"?"起来走走，喝口水吧":standing?"陪我起来走走吧！":"陪我喝口水吧！";
const greetings={
  "talk-feed":["奶茶要加双份珍珠！","这颗玉米，够甜。"],
  "talk-hello":["嗨，给我挪个小角落？","玉米肠泽泽，报到。"],
  "talk-pat":["再摸一下，就一下！","发型……算了，随你。"],
  "talk-break":["手指也该下课啦。","刚才那段，敲得挺快。"],
  "talk-return":["回来啦，刚好想你了。","你回来啦，我没睡。"]
};
if(Object.hasOwn(greetings,kind)){
  document.body.classList.add("conversation");
  document.querySelector("img").remove();
  document.querySelector("strong").textContent=greetings[kind][Number(data.get("theme")==="gold")];
}

// Draw the tail and body in one stroke, including when clamped at a screen edge.
const x=Number(data.get("tail"))||106;
document.querySelector("#outline").setAttribute("d",
  "M33 8H179C213 8 213 58 179 58H"+(x+14)+
  " c-6 0-7 5-12 9q-3 2-4-1l-2-5q-1-3-6-3H33C-1 58-1 8 33 8Z");
