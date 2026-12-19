use super::*;
pub fn report(app: &AppHandle, data: V) -> Result<V> {
    if let Some(b) = data["frame"].as_str() {
        fs::write(".build/frames.b64", b)?;
        return Ok(V::Null);
    }
    println!("{data}");
    match data.as_str(){
 Some("settings")=>open_settings(app)?,
 Some("check")=>app.get_webview_window("settings").ok_or("settings")?.eval(r#"(async()=>{
 try {
   for(let i=0;i<7;i++)select(i);
   const code=document.querySelector('#support-code');
   await Promise.all(Array.from(document.images,img=>img.decode()));
   document.querySelector('.support button').click();
   if(!code.open||!document.body.innerText.includes('mogujiao')||!document.body.innerText.includes('tingting99i')||document.querySelectorAll('.credits>div').length!==1)throw Error('about');
   code.querySelector('button').click();
   if(code.open)throw Error('close');
   select(0);document.querySelector('.card[data-id=blond]').click();center.update('size',80);center.update('water',true);
 } catch(e){await __TAURI__.core.invoke('host',{op:'report',data:'FAIL'})}
 })()"#)?,
 Some("confirm")=>{
 let p=app.state::<State>().prefs.lock().unwrap().clone();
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
        std::thread::sleep(Duration::from_secs(if env::var_os("CZ_SOAK").is_some(){200}else{18}));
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
