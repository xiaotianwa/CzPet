'use strict';
const $=q=>document.querySelector(q);
const error=e=>{$('#error').textContent=String(e);setTimeout(()=>$('#error').textContent='',4000)};
$('#min').onclick=()=>native('min');
$('#close').onclick=()=>native('close');
native('open').then(data=>openNotes(data.items)).catch(error);

function openNotes(items){
  let editing=null,saving=false;
  const text=$('textarea'),time=$('input'),pin=$('#pin');
  pin.hidden=false;
  pin.onclick=async()=>{
    const top=pin.getAttribute('aria-pressed')!=='true';
    await native('pin',top);pin.setAttribute('aria-pressed',top);
    pin.textContent=top?'已置顶':'置顶';
  };
  function reset(){
    editing=null;$('form').reset();$('#save').textContent='记下';$('#cancel').hidden=true;
  }
  $('#cancel').onclick=reset;
  function button(title,click){
    const node=document.createElement('button');
    node.textContent=title;node.onclick=click;return node;
  }
  function render(){
    const rows=$('#rows');rows.replaceChildren();
    $('#counter').textContent='待办 '+items.filter(x=>!x.done).length+' / '+items.length;
    if(!items.length){
      const empty=document.createElement('div');empty.className='empty';
      empty.innerText='还没有便签\n选好时间，到点我来提醒你。';rows.append(empty);
    }
    for(const item of [...items].sort((a,b)=>Number(a.done)-Number(b.done))){
      const line=document.createElement('div');line.className='item'+(item.done?' done':'');
      const copy=document.createElement('div');copy.textContent=item.text;
      if(item.due){
        const label=document.createElement('small');
        label.textContent=(item.alerted?'已提醒 · ':'')+new Date(item.due).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
        copy.append(label);
      }
      const toggle=button(item.done?'✓':'',async()=>{
        if(await commit(items.map(i=>i===item?{...i,done:!i.done}:i))){
          if(!item.done)native('complete');
          if(editing===item.id)reset();
        }
      });
      toggle.className='status';toggle.title=item.done?'恢复待办':'标记完成';toggle.setAttribute('aria-label',toggle.title);
      const edit=button('编辑',()=>{
        editing=item.id;text.value=item.text;time.value='';
        if(item.due){const d=new Date(item.due);time.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
        $('#save').textContent='保存';$('#cancel').hidden=false;text.focus();
      });
      const remove=button('删除',async()=>{
        if(remove.textContent==='删除'){remove.textContent='确认';setTimeout(()=>remove.textContent='删除',3500);return}
        if(await commit(items.filter(i=>i!==item))&&editing===item.id)reset();
      });
      line.append(toggle,copy,edit,remove);rows.append(line);
    }
  }
  async function commit(next){
    if(saving)return false;
    saving=true;
    try{await native('save',next);items=next;render();return true}
    catch(e){error(e);return false}
    finally{saving=false}
  }
  $('form').onsubmit=async e=>{
    e.preventDefault();
    const due=time.value?new Date(time.value).getTime():null;
    const old=items.find(i=>i.id===editing);
    if(!text.value.trim())return error('请写下便签内容');
    if(due&&due!==old?.due&&due<=Date.now())return error('请选择未来的提醒时间');
    const row={text:text.value.trim(),due,done:old?.done??false,id:editing||crypto.randomUUID(),alerted:old?.due===due&&!!old?.alerted};
    if(await commit([row,...items.filter(i=>i.id!==editing)]))reset();
  };
  window.refreshNotes=latest=>{items=latest;render()};
  render();
}
