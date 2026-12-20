use super::*;
pub fn report(app: &AppHandle, data: V) -> Result<V> {
    if let Some(b) = data["frame"].as_str() {
        fs::write(".build/frames.b64", b)?;
        return Ok(V::Null);
    }
    println!("{data}");
    match data.as_str(){
 Some("tools")=>{
   let state=app.state::<State>();
   *state.basket.lock().unwrap()=vec![env::current_exe()?,env::current_dir()?.join("Cargo.toml")];
   desk::menu(app,"quick");
 },
 Some("tools-test")=>app.get_webview_window("desk").ok_or("desk")?.eval(include_str!("../verify-desk.js"))?,
 Some("tools-ok")=>{
   let w=app.get_webview_window("desk").ok_or("desk")?;
   w.set_always_on_top(true)?;
   snip::open(app)?;
 },
 Some("test-pin")=>{
   let w=app.get_webview_window("desk").ok_or("desk")?;
   let pin=app.get_webview_window("snip-0").ok_or("pin")?;
   let a=w.inner_position()?;let p=pin.inner_position()?;
   let x=a.x-p.x+30;let y=a.y-p.y+50;
   if x<0||y<0{return Err("test windows on different monitors".into())}
   pin.eval(format!("window.testArea=[{x},{y}];"))?;
   pin.eval(r#"(async()=>{
     const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
     try{
       const [x,y]=window.testArea.map(n=>n/devicePixelRatio);
       start={x,y};await window.onpointerup({button:0,clientX:x+150,clientY:y+90});
       if(!pinned||canvas.width<120||canvas.getContext('2d').getImageData(0,0,1,1).data[3]!==255)throw Error('capture '+tip.innerText);
       window.onwheel({preventDefault(){},deltaY:-1});
       await native('theme');
       if(zoom<=1)throw Error('zoom');
       canvas.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
       await native('theme');
       if(!fold)throw Error('fold');
       await report('pin-ok');
     }catch(e){await report(String(e)+e.stack);await report('FAIL')}
   })()"#)?;
 },
 Some("pin-ok")=>{
   app.get_webview_window("snip-0").ok_or("snip")?.close()?;
   app.get_webview_window("desk").ok_or("desk")?.close()?;
   send(app,"verified",data.clone());
 },
 Some("extras")=>extras::open(app)?,
 Some("test-extras")=>app.get_webview_window("notes").ok_or("notes window")?.eval(include_str!("../verify-extras.js"))?,
 Some("notes-ok")=>send(app,"verified",data.clone()),
 Some("check-extras")=>{
   let state=app.state::<State>();
   let path=&state.file;
   let notes:V=serde_json::from_slice(&fs::read(path.with_file_name("notes.json"))?)?;
   if notes[0]["alerted"]!=true||*state.message.lock().unwrap()!="测试提醒"||
       app.get_webview_window("bubble").is_none(){return Err("extra storage or reminder".into())}
 },
 Some("settings")=>popup::show(app)?,
 Some("popup-check")=>app.get_webview_window("popup").ok_or("missing menu")?.eval(r#"
 if(document.querySelector('.sizes [aria-pressed=true]')&&document.body.classList.contains('gold')){
   document.querySelector('[data-do="settings"]').click();
 }else native('report','FAIL');"#)?,
 Some("walk-check")=>app.get_webview_window("settings").ok_or("settings")?.eval(r#"(async()=>{
   try{
     select(2);document.getElementById('f-preview-walk').click();
     const frame=document.querySelector('.walk-preview iframe').contentWindow;
     for(let n=0;n<55&&!frame.drawWalk;n++)await new Promise(r=>setTimeout(r,90));
     frame.drawWalk(2100);const canvas=frame.document.querySelector('canvas'),left=canvas.toDataURL();
     frame.drawWalk(5100);
     if(canvas.toDataURL()===left)throw Error('static preview');
     frame.replay();document.querySelector('.walk-preview').close();
     await __TAURI__.core.invoke('host',{op:'report',data:'preview-ok'});
   }catch(e){await __TAURI__.core.invoke('host',{op:'report',data:String(e)});await __TAURI__.core.invoke('host',{op:'report',data:'FAIL'})}
 })()"#)?,
 Some("preview-ok")=>send(app,"verified",data.clone()),
 Some("check")=>app.get_webview_window("settings").ok_or("settings")?.eval(r#"(async()=>{
 try {
   for(let i=0;i<7;i++)select(i);
   const code=document.querySelector('#support-code');
   await Promise.all(Array.from(document.images,img=>img.decode()));
   document.querySelector('.support button').click();
   if(!code.open||!document.body.innerText.includes('mogujiao')||!document.body.innerText.includes('tingting99i')||document.querySelectorAll('.credits>div').length!==1)throw Error('about');
   code.querySelector('button').click();
   if(code.open)throw Error('close');
   select(2);document.querySelector('#f-personal').click();
   const form=document.querySelector('.personal form');
   form.elements.namedItem('nick').value='小新';form.requestSubmit();
   select(0);document.querySelector('.card[data-id=blond]').click();center.update('size',80);center.update('water',true);
 } catch(e){await __TAURI__.core.invoke('host',{op:'report',data:'FAIL'})}
 })()"#)?,
 Some("confirm")=>{
 let p=app.state::<State>().prefs.lock().unwrap().clone();
 if p["goldTalk"]["nick"]!="小新"{return Err("personal".into())}
 if p["water"]!=true||!p["timing"]["next"]["water"].is_number()||p["size"]!=80||p["character"]!="blond"||app.get_webview_window("bubble").is_none(){return Err(format!("settings: {p}").into())}
 },
 Some("PASS")=>app.exit(0),
 Some("FAIL")=>app.exit(1),
 _=>{}
 }
    Ok(V::Null)
}
pub fn watch(w: &Win) {
    let a = w.app_handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(if env::var_os("CZ_SOAK").is_some(){200}else{36}));
        println!("TIMEOUT");
        a.exit(2);
    });
}
pub fn prepare_upgrade(app: &AppHandle) -> std::io::Result<()> {
    if env::var_os("CZ_VERIFY_UPGRADE").is_none() { return Ok(()); }
    let state = app.state::<State>();
    let base = state.file.parent().unwrap();
    let dir = base.join("ChenZePetLite");
    fs::create_dir(&dir)?;
    let target = dir.join(upgrade::EXE);
    if env::var_os("CZ_VERIFY_ROLLBACK").is_some() {
        fs::write(base.join("测试 桌面"), b"blocked")?;
    }
    fs::copy(".build/oldverify-1.0.1.exe", &target)?;
    assert_eq!(upgrade::version(&target).as_deref(), Some("1.0.1"));
    fs::write(&state.file, r#"{"character":"blond","size":80}"#)?;
    let child = std::process::Command::new(&target)
        .env("WEBVIEW2_USER_DATA_FOLDER", base.join("old-webview")).spawn()?;
    println!("upgrading PID {} at {:?}", child.id(), target);
    Ok(())
}

pub fn wizard(w: &Win) {
    watch(w);
    let window = w.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1250));
        if env::var_os("CZ_VERIFY_UPGRADE").is_some() {
            window.eval("window.checkUpgrade=true").unwrap();
            if env::var_os("CZ_VERIFY_ROLLBACK").is_some() {
                window.eval("window.checkRollback=true").unwrap();
            }
        }
        window.eval(r#"(async()=>{
 const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
 try{
 const start=document.getElementById('start');
 if(start.disabled||!document.getElementById('location').value.includes('ChenZePetLite'))throw Error('setup');
 if(!document.getElementById('shortcut').checked)throw Error('shortcut not checked');
 if(window.checkUpgrade && start.textContent!=='立即升级')throw Error('upgrade not detected');
 if(window.checkUpgrade) await report('upgrade detected');
 start.click();
 for(let n=0;n<100&&!complete&&!document.getElementById('error').textContent;n++)await new Promise(r=>setTimeout(r,100));
 if(window.checkRollback){
   if(complete||!document.getElementById('error').textContent.includes('程序已回滚'))throw Error('rollback not detected');
   await report('rollback detected');await report('PASS');return;
 }
 if(!complete)throw Error(document.getElementById('error').textContent);
 if(window.checkUpgrade && document.querySelector('h1').textContent!=='升级完成')throw Error('upgrade failed');
 if(!document.getElementById('hint').textContent.includes('已创建桌面快捷方式'))throw Error('shortcut not created: '+document.getElementById('hint').textContent);
 await report('PASS');
 }catch(e){await report(String(e));await report('FAIL')}
 })()"#).unwrap();
    });
}
pub fn shown(w: &Win) -> tauri::Result<()> {
    println!("shown {} {:?}", w.label(), w.inner_size());
    if w.label() == "pet" {
        if env::var_os("CZ_SOAK").is_some() {
            return w.eval(r#"(async()=>{
              const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
              try {
                for(let n=0;n<90;n++){
                  if(n>=15&&n<60){
                    if(n%5===0)receive('update',['character',n%10?'gold':'blond']);
                    receive('activity',{type:'key-down',slot:30,held:[30]});
                    await new Promise(r=>setTimeout(r,70));
                    receive('activity',{type:'key-up',slot:30,held:[]});
                    receive('track',{x:300+n,y:500});
                  }
                  if(n===75)receive('visibility',true);
                  if(n%10===0)await report({second:n,phase:n<15?'startup':n<60?'active':n<75?'idle':'hidden',canvases:document.querySelectorAll('canvas').length});
                  await new Promise(r=>setTimeout(r,n>=15&&n<60?930:1000));
                }
                await report('PASS');
              }catch(e){await report(String(e));await report('FAIL')}
            })()"#);
        }
        w.eval(format!(
            "window.compareFrames=()=>{};{}",
            include_str!("../frames.js").trim_end_matches([';', '\n', '\r']),
            include_str!("../verify.js")
        ))?
    }
    Ok(())
}
