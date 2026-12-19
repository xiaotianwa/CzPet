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
        std::thread::sleep(Duration::from_secs(18));
        println!("TIMEOUT");
        a.exit(2);
    });
}
pub fn wizard(w: &Win) {
    watch(w);
    let window = w.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1250));
        window.eval(r#"(async()=>{
 const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
 try{
 const start=document.getElementById('start');
 if(start.disabled||!document.getElementById('location').value.includes('ChenZePetLite'))throw Error('setup');
 if(!document.getElementById('shortcut').checked)throw Error('shortcut not checked');
 start.click();
 for(let n=0;n<80&&!complete;n++)await new Promise(r=>setTimeout(r,100));
 if(!complete)throw Error(document.getElementById('error').textContent);
 if(!document.getElementById('hint').textContent.includes('已创建桌面快捷方式'))throw Error('shortcut not created: '+document.getElementById('hint').textContent);
 await report('PASS');
 }catch(e){await report(String(e));await report('FAIL')}
 })()"#).unwrap();
    });
}
pub fn shown(w: &Win) -> tauri::Result<()> {
    println!("shown {} {:?}", w.label(), w.inner_size());
    if w.label() == "pet" {
        w.eval(format!(
            "window.compareFrames=()=>{};{}",
            include_str!("../frames.js").trim_end_matches([';', '\n', '\r']),
            include_str!("../verify.js")
        ))?
    }
    Ok(())
}
