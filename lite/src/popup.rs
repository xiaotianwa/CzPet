use super::*;

pub fn show(app:&AppHandle)->Result<()>{
    let cursor=app.cursor_position()?;
    let mon=app.monitor_from_point(cursor.x,cursor.y)?.ok_or("无法定位屏幕")?;
    let a=mon.work_area();
    let scale=mon.scale_factor();
    let width=(280.*scale).round().min(a.size.width as f64);
    let height=(410.*scale).round().min(a.size.height as f64);
    let x=cursor.x.clamp(a.position.x as f64,a.position.x as f64+a.size.width as f64-width);
    let y=cursor.y.clamp(a.position.y as f64,a.position.y as f64+a.size.height as f64-height);
    let existing=app.get_webview_window("popup");
    let reuse=existing.is_some();
    let w=if let Some(w)=existing{w}else{
        let w=Builder::new(app,"popup",WebviewUrl::App("renderer/popup.html".into()))
            .title("桌宠菜单").visible(false).decorations(false).transparent(true)
            .resizable(false).shadow(false).skip_taskbar(true).always_on_top(true)
            .inner_size(width/scale,height/scale).build()?;
        let handle=app.clone();
        w.on_window_event(move |e|{
            if let tauri::WindowEvent::Focused(false)=e{
                if let Some(menu)=handle.get_webview_window("popup"){let _=menu.hide();}
            }
        });
        w
    };
    w.set_position(tauri::PhysicalPosition::new(x as i32,y as i32))?;
    w.set_size(tauri::PhysicalSize::new(width as u32,height as u32))?;
    if reuse{w.eval("window.refreshPopup?.()")?;}
    Ok(())
}

pub fn handle(w:&Win,op:&str,data:V)->Result<V>{
    let app=w.app_handle();
    let state=app.state::<State>();
    match op {
        "open"=>{
            let entries=desk::load(&state).unwrap_or_default();
            let titles:Vec<_>=entries["quick"].as_array().into_iter().flatten()
                .map(|v|v["title"].as_str().unwrap_or("入口")).collect();
            let p=state.prefs.lock().unwrap();
            return Ok(json!({"theme":p["character"],"size":p["size"],"titles":titles}));
        }
        "ready"=>{w.show()?;w.set_focus()?;}
        "run"=>{
            w.hide()?;
            match data.as_str().unwrap_or_default(){
                "dismiss"=>{},
                "settings"=>open_settings(app)?,
                "notes"=>extras::open(app)?,
                "feed"=>send(app,"feed",V::Null),
                id if desk::menu(app,id)=>{},
                id=>{
                    let n=id.parse::<u32>()?;
                    if !(50..=118).contains(&n){return Err("大小无效".into())}
                    send(app,"update",json!(["size",n]));
                }
            }
        }
        _=>return Err("未知请求".into())
    }
    Ok(V::Null)
}
