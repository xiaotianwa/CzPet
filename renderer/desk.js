'use strict';
const $=q=>document.querySelector(q), tabs={
  quick:['常用入口','把常用应用、文件夹或网址放在这里，也能直接从桌宠右键菜单打开。','＋ 添加入口','还没有入口，先添加一个吧'],
  basket:['文件暂存篮','把文件拖给桌宠或这个窗口。选好后按住「拖出文件」拖到目标位置。','＋ 添加文件','把不同文件夹里的文件拖到这里'],
  phrases:['常用短语','把常用的回复和模板收在一起。点击复制，再粘贴到需要的地方。','＋ 添加短语','先收藏一句经常用到的话吧']
};
const symbols={
  app:'M3 4h18v16H3zM3 9h18M7 6.5h.2m3 0h.2',
  web:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
  folder:'M3 5h7l2 3h9v12H3zM3 11h18',
  phrase:'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6'
};
const dialog=$('dialog'),sel=new Set();
let tab=window.firstTab||'quick',store,editing,timer;
const basename=s=>s.split(/[\\/]/).pop();
function toast(s){clearTimeout(timer);$('output').textContent=s;$('output').hidden=false;timer=setTimeout(()=>$('output').hidden=true,2700)}
function error(e){if(dialog.open)$('form small').textContent=String(e);else toast(String(e))}
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text??'';if(cls)n.className=cls;return n}
function button(label,fn,cls){
  const b=node('button',label,cls);
  b.onclick=()=>Promise.resolve().then(()=>fn(b)).catch(error);return b;
}
function counts(){
  const basket=tab==='basket';
  for(const id of ['all','drag','remove'])$('#'+id).hidden=!basket;
  $('#remove').disabled=$('#drag').disabled=!sel.size;
  $('#caption').textContent=basket?'已选 '+sel.size+' / '+store.basket.length:tab==='quick'?'共 '+store.quick.length+' 个入口 · 仅在本机保存':'共 '+store.phrases.length+' 条 · 仅在本机保存，不读取剪贴板';
  $('#all').textContent=sel.size&&sel.size===store.basket.length?'取消全选':'全选';
}
function render(){
  const [title,desc,action,empty]=tabs[tab];
  $('h1').textContent=title;$('p').textContent=desc;$('#add').textContent=action;
  document.body.dataset.theme=store.theme;
  $('#buddy').src='../assets/characters/'+store.theme+'-front.png';
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===tab));
  const list=$('main'),q=$('#search').value.trim().toLowerCase();
  list.replaceChildren();
  store[tab].forEach((item,index)=>{
    const basket=tab==='basket';
    const value=basket?item:item.value,name=basket?basename(item)||item:item.title;
    if(!(name+'\n'+value).toLowerCase().includes(q))return;
    const row=node('div','','row'),copy=node('div','','summary');
    copy.append(node('b',name),node('small',value));row.title=value;
    if(basket){
      const check=node('input');check.type='checkbox';check.checked=sel.has(item);check.setAttribute('aria-label',name);
      check.onchange=()=>{if(check.checked)sel.add(item);else sel.delete(item);counts()};
      copy.onclick=()=>check.click();row.append(check,copy,button('移出',()=>remove([item]),'minor'));
    }else{
      const mark=node('span','','mark');
      mark.innerHTML='<svg viewBox="0 0 24 24"><path d="'+symbols[item.kind]+'"/></svg>';
      const main=button(tab==='quick'?'打开':'复制',async()=>{
        if(tab==='quick')return native('launch',index);
        try{await navigator.clipboard.writeText(value)}
        catch{
          const field=node('textarea');field.value=value;document.body.append(field);field.select();
          const ok=document.execCommand('copy');field.remove();if(!ok)throw Error('复制失败，请在编辑窗口手动复制');
        }
        toast('已复制「'+name+'」');
      });
      row.append(mark,copy,main,button('编辑',()=>edit(index),'minor'),button('删除',async b=>{
        if(b.textContent!=='确认'){b.textContent='确认';setTimeout(()=>b.textContent='删除',3000);return}
        await native('remove',{tab,index});await reloadDesk();
      },'minor'));
    }
    list.append(row);
  });
  if(!list.children.length)list.append(node('div',q?'没有匹配项':empty,'empty'));
  counts();
}
async function reloadDesk(){
  store=await native('open');
  for(const item of sel)if(!store.basket.includes(item))sel.delete(item);
  render();
}
async function switchDesk(next){
  if(dialog.open){toast('先保存或取消当前编辑');return}
  tab=next;$('#search').value='';$('main').scrollTop=0;
  try{await reloadDesk()}catch(e){error(e)}
}
function fieldType(){
  const text=tab==='phrases',web=$('#kind').value==='web';
  $('#choose').hidden=text||web;
  $('#prompt').textContent=text?'短语正文':web?'网址':'路径';
  $('#value').placeholder=text?'输入要复制的内容':web?'https://example.com':'点击下方按钮选择，或输入完整路径';
  $('#value').rows=text?5:2;
}
function edit(index){
  editing=index;
  const item=store[tab][index],text=tab==='phrases';
  $('h2').textContent=(item?'编辑':'添加')+(text?'短语':'快捷入口');
  $('#type').hidden=text;$('#kind').value=item?.kind||'app';
  $('#value').value=item?.value||'';$('#name').value=item?.title||'';
  $('#name').placeholder=text?'例如，收件信息':'例如，工作资料';
  $('form small').textContent='';fieldType();dialog.showModal();
}
$('#kind').onchange=()=>{$('#value').value='';fieldType()};
$('#choose').onclick=async()=>{
  try{
    const file=await native('choose',$('#kind').value);
    if(!file)return;
    $('#value').value=file;if(!$('#name').value)$('#name').value=(basename(file)||file).replace(/\.(lnk|exe)$/i,'').slice(0,36);
  }catch(e){error(e)}
};
$('form').onsubmit=async e=>{
  e.preventDefault();if($('#save').disabled)return;
  const item={kind:tab==='phrases'?'phrase':$('#kind').value,title:$('#name').value.trim(),value:$('#value').value};
  if(tab==='quick')item.value=item.value.trim();
  try{
    $('#save').disabled=true;
    await native('save',{item,index:editing,tab});dialog.close();$('#search').value='';await reloadDesk();
  }catch(e){error(e)}finally{$('#save').disabled=false}
};
$('#cancel').onclick=()=>dialog.close();
$('#add').onclick=async()=>{
  if(tab!=='basket')return edit(null);
  try{await native('choose','basket');await reloadDesk()}catch(e){error(e)}
};
async function remove(paths){await native('removeFiles',paths);await reloadDesk()}
$('#remove').onclick=()=>remove([...sel]).catch(error);
$('#all').onclick=()=>{
  if(sel.size===store.basket.length)sel.clear();else for(const p of store.basket)sel.add(p);
  render();
};
let origin=null;
$('#drag').onpointerdown=e=>{
  if(e.button||!sel.size)return;
  origin=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId);
};
$('#drag').onpointermove=async e=>{
  if(!origin||!(e.buttons&1)||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<4)return;
  origin=null;e.target.releasePointerCapture(e.pointerId);
  try{if(await native('dragFiles',[...sel]))toast('已拖出，原文件仍在原处')}catch(e){error(e)}
};
$('#drag').onpointerup=()=>{if(origin)toast('按住按钮，拖到目标文件夹再松手');origin=null};
$('#drag').onpointercancel=()=>origin=null;
$('#search').oninput=()=>{if(store)render()};
$('#pin').onclick=async()=>{
  const pin=$('#pin'),next=pin.getAttribute('aria-pressed')!=='true';
  await native('pin',next);pin.setAttribute('aria-pressed',next);pin.textContent=next?'已置顶':'置顶';
};
$('#min').onclick=()=>native('min');$('#close').onclick=()=>native('close');
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>switchDesk(b.dataset.tab));
switchDesk(tab);

