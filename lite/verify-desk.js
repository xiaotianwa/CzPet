(async()=>{
 const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
   if(!store||tab!=='quick')throw Error('desk startup');
   $('#add').click();$('#kind').value='web';$('#kind').onchange();
   $('#name').value='示例';$('#value').value='https://example.com';
   $('form').requestSubmit();await wait(200);
   if(store.quick.length!==1)throw Error('quick '+$('form small').textContent);
   await native('launch',0);
   await switchDesk('phrases');
   $('#add').click();$('#name').value='问候';$('#value').value='你好呀';
   $('form').requestSubmit();await wait(150);
   if(store.phrases.length!==1)throw Error('phrase');
   let copied;
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>copied=t}});
   $('.row button').click();await wait(100);
   if(copied!=='你好呀')throw Error('copy');
   await switchDesk('basket');$('#all').click();
   if(sel.size!==2||$('#drag').disabled)throw Error('basket');
   $('#remove').click();await wait(150);
   if(store.basket.length)throw Error('remove');
   await report('tools-ok');
 }catch(e){await report(String(e)+e.stack);await report('FAIL')}
})();
