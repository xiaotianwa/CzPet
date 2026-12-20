use super::*;

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let id="notes";
    if let Some(w)=app.get_webview_window(id) {
        w.unminimize()?;
        w.show()?;
        return w.set_focus();
    }
    let (mut width,mut height)=(376.0_f64,474.0_f64);
    if let Ok(point)=app.cursor_position() {
        if let Some(m)=app.monitor_from_point(point.x,point.y)? {
            width=width.min(m.work_area().size.width as f64/m.scale_factor());
            height=height.min(m.work_area().size.height as f64/m.scale_factor());
        }
    }
    Builder::new(app,id,WebviewUrl::App("renderer/extras.html".into()))
        .title("桌面便签")
        .decorations(false).resizable(false).inner_size(width,height)
        .center().build()?;
    Ok(())
}

fn read(path:&PathBuf) -> Result<V> {
    match fs::read(path) {
        Ok(bytes)=>Ok(serde_json::from_slice(&bytes)?),
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(json!([])),
        Err(e)=>Err(e.into())
    }
}
fn deadline(items:&V) -> Option<u64> {
    items.as_array()?.iter().filter(|v|v["done"]!=true && v["alerted"]!=true)
        .filter_map(|v|v["due"].as_u64()).min()
}
pub fn handle(w:&Win,state:&State,op:&str,data:V) -> Result<V> {
    let app=w.app_handle();
    let file=state.file.with_file_name("notes.json");
    match (w.label(),op) {
        ("notes","close")=>w.close()?,
        ("notes","min")=>w.minimize()?,
        ("notes","move")=>w.start_dragging()?,
        ("notes","pin")=>w.set_always_on_top(data==true)?,
        ("notes","open")=>return Ok(json!({"items":read(&file)?})),
        ("notes","save")=>{
            let rows=data.as_array().ok_or("便签无效")?;
            if rows.iter().any(|v|v["text"].as_str().is_none_or(|s|s.trim().is_empty()||s.chars().count()>120)
                || !v["done"].is_boolean() || (!v["due"].is_null()&&!v["due"].is_u64())) {
                return Err("请检查便签内容和时间".into());
            }
            config::atomic(&file,&data)?;
            send(app,"deadline",json!(deadline(&data)));
        }
        ("notes","complete")=>send(app,"completed",V::Null),
        ("pet","nextNote")=>return Ok(json!(deadline(&read(&file)?))),
        ("pet","notifyNote")=>{
            let mut items=read(&file)?;
            let now=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)?.as_millis() as u64;
            if let Some(next)=deadline(&items).filter(|&t|t<=now) {
                let row=items.as_array_mut().unwrap().iter_mut().find(|v|
                    v["done"]!=true && v["alerted"]!=true && v["due"]==next).unwrap();
                *state.message.lock().unwrap()=row["text"].as_str().unwrap_or_default().to_owned();
                row["alerted"]=json!(true);
                config::atomic(&file,&items)?;
                if let Some(window)=app.get_webview_window("notes"){
                    let _=window.eval(format!("window.refreshNotes?.({items})"));
                }
                return Ok(json!({"show":true,"next":deadline(&items)}));
            }
            return Ok(json!({"next":deadline(&items)}));
        }
        ("bubble","noteText")=>return Ok(json!(state.message.lock().unwrap().as_str())),
        _=>return Err("操作不可用".into()),
    }
    Ok(V::Null)
}

#[test]
fn skip_done_and_delivered() {
    let items=json!([{"done":true,"due":2},{"due":8},{"due":3,"alerted":true},{"due":5},{"due":null}]);
    assert_eq!(deadline(&items),Some(5));
    assert_eq!(deadline(&json!([])),None);
}
