const data=new URLSearchParams(location.search);
const kind=data.get("kind");
const standing=kind==="stand";
document.body.dataset.theme=data.get("theme");
document.body.dataset.side=data.get("side");
document.querySelector("img").src=standing?"stand.svg":"water.svg";
document.querySelector("strong").textContent=kind==="both"?"起来走走，喝口水吧":standing?"陪我起来走走吧！":"陪我喝口水吧！";

// Draw the tail and body in one stroke, including when clamped at a screen edge.
const x=Number(data.get("tail"))||106;
document.querySelector("#outline").setAttribute("d",
  "M33 8H179C213 8 213 58 179 58H"+(x+14)+
  " c-6 0-7 5-12 9q-3 2-4-1l-2-5q-1-3-6-3H33C-1 58-1 8 33 8Z");
