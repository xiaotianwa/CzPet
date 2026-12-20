(async()=>{
 const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
   if(document.querySelector("canvas")||document.body.scrollHeight>innerHeight+1)throw Error("notes layout");
   $('textarea').value='测试';$('#save').click();await wait(120);
   $('#rows .item button:nth-child(3)').click();
   $('textarea').value='编辑';$('#save').click();await wait(120);
   $('.status').click();await wait(120);
   const row=(await native('open')).items[0];
   if(!row.done||row.text!=='编辑')throw Error('edit and complete');
   $('textarea').value='第二条';$('#save').click();await wait(120);
   if((await native('open')).items.length!==2)throw Error('add second note');
   const second=$('.item button:last-child');second.click();second.click();await wait(120);
   const remove=$('.item button:last-child');remove.click();remove.click();await wait(120);
   if((await native('open')).items.length)throw Error('delete');
   await native('save',[{...row,text:'测试提醒',done:false,due:Date.now()+400}]);
   await report('notes-ok');await native('close');
 }catch(e){await report(String(e)+e.stack);await report('FAIL')}
})();
