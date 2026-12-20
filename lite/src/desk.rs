use tauri::menu::SubmenuBuilder;
use super::*;
use windows::{
    core::HSTRING,
    Win32::{
        Foundation::{HWND, GlobalFree},
        System::{Com::*, Memory::*, Ole::*},
        UI::Shell::*,
    },
};

pub(super) fn load(state:&State)->Result<V>{
    match fs::read(state.file.with_file_name("desk.json")){
        Ok(bytes)=>{let data:V=serde_json::from_slice(&bytes)?;
            if !data["quick"].is_array()||!data["phrases"].is_array(){return Err("工具数据格式异常".into())}
            Ok(data)
        }
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(json!({"quick":[],"phrases":[]})),
        Err(e)=>Err(e.into())
    }
}
pub fn shortcuts(app:&AppHandle)->tauri::Result<tauri::menu::Submenu<tauri::Wry>>{
    let mut sub=SubmenuBuilder::new(app,"快捷启动");
    if let Ok(data)=load(&app.state::<State>()){
        for (i,v) in data["quick"].as_array().unwrap().iter().enumerate(){
            sub=sub.text(format!("launch-{i}"),v["title"].as_str().unwrap_or("入口").replace('&',"&&"));
        }
        if data["quick"][0].is_object(){sub=sub.separator()}
    }
    sub.text("quick","管理快捷入口…").build()
}
fn open(app:&AppHandle,tab:&str)->Result<()>{
    let w=if let Some(w)=app.get_webview_window("desk"){
        w.unminimize()?; w.show()?;
        w.eval(format!("window.switchDesk?.('{}')",tab))?;w
    }else{
        let mut size=(450_f64,548_f64);
        let p=app.cursor_position()?;
        if let Some(m)=app.monitor_from_point(p.x,p.y)?{
            let area=m.work_area();
            size.0=size.0.min(area.size.width as f64/m.scale_factor());
            size.1=size.1.min(area.size.height as f64/m.scale_factor());
        }
        let w=Builder::new(app,"desk",WebviewUrl::App("renderer/desk.html".into()))
            .initialization_script(format!("window.firstTab='{tab}'"))
            .title("陈泽桌宠 · 桌面工具").decorations(false).inner_size(size.0,size.1)
            .min_inner_size(size.0.min(380.),size.1.min(395.)).center().build()?;
        accept_drops(&w);w
    };
    w.set_focus()?;Ok(())
}
pub fn accept_drops(w:&Win){
    let app=w.app_handle().clone();
    w.on_window_event(move|event|{
        if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop{paths,..})=event{
            collect(&app.state::<State>(),paths);
            let a=app.clone();
            let _=app.run_on_main_thread(move||{let _=open(&a,"basket");});
        }
    });
}
fn collect(state:&State,paths:&[PathBuf]){
    let mut b=state.basket.lock().unwrap();
    for p in paths{
        if p.is_absolute()&&!b.contains(p){b.push(p.clone())}
    }
}
fn allowed(v:&V)->bool{
    let Some(t)=v["value"].as_str() else{return false};
    if t.chars().any(char::is_control)||t.trim().is_empty(){return false}
    let p=std::path::Path::new(t);
    match v["kind"].as_str(){
        Some("web")=>tauri::Url::parse(t).is_ok_and(|u|matches!(u.scheme(),"https"|"http")&&u.host().is_some()&&u.username().is_empty()&&u.password().is_none()),
        Some("folder")=>p.is_absolute()&&p.is_dir(),
        Some("app")=>p.is_absolute()&&p.is_file()&&p.extension().is_some_and(|e|e.eq_ignore_ascii_case("exe")||e.eq_ignore_ascii_case("lnk")),
        _=>false
    }
}
fn launch(state:&State,i:usize)->Result<()>{
    let data=load(state)?;
    let v=&data["quick"][i];
    if !allowed(v){return Err("无法打开，请检查路径或网址".into())}
    if cfg!(feature="verify"){return Ok(())}
    let t=v["value"].as_str().unwrap();
    let path=HSTRING::from(t);
    let work=if v["kind"]=="app"{std::path::Path::new(t).parent().map(|p|HSTRING::from(p.as_os_str()))}else{None};
    let h=unsafe{windows_sys::Win32::UI::Shell::ShellExecuteW(std::ptr::null_mut(),windows_sys::w!("open"),path.as_ptr(),std::ptr::null(),work.as_ref().map_or(std::ptr::null(),|p|p.as_ptr()),1)};
    if h as isize<=32{return Err("Windows 未能打开这个入口".into())}
    Ok(())
}
pub fn menu(app:&AppHandle,id:&str)->bool{
    let result=match id{
        "quick"|"basket"|"phrases"=>open(app,id),
        "snip"=>snip::open(app),
        _=>if let Some(i)=id.strip_prefix("launch-").and_then(|n|n.parse::<usize>().ok()){
            launch(&app.state::<State>(),i)
        }else{return false},
    };
    if let Err(e)=result{
        let msg=HSTRING::from(e.to_string());
        unsafe{windows_sys::Win32::UI::WindowsAndMessaging::MessageBoxW(std::ptr::null_mut(),msg.as_ptr(),windows_sys::w!("陈泽桌宠"),48);}
    }
    true
}

struct Apartment;
impl Drop for Apartment{fn drop(&mut self){unsafe{OleUninitialize()}}}
fn apartment()->Result<Apartment>{unsafe{OleInitialize(None)?};Ok(Apartment)}
fn choose(w:&Win,kind:&str)->Result<Vec<PathBuf>>{
    let _guard=apartment()?;
    unsafe{
        let picker:IFileOpenDialog=CoCreateInstance(&FileOpenDialog,None,CLSCTX_INPROC_SERVER)?;
        let mut opts=picker.GetOptions()?|FOS_FORCEFILESYSTEM|FOS_DONTADDTORECENT|FOS_FILEMUSTEXIST|FOS_NODEREFERENCELINKS;
        if kind=="folder"{opts|=FOS_PICKFOLDERS}
        if kind=="basket"{opts|=FOS_ALLOWMULTISELECT}
        if kind=="app"{
            picker.SetFileTypes(&[Common::COMDLG_FILTERSPEC{pszName:windows::core::w!("应用和快捷方式"),pszSpec:windows::core::w!("*.exe;*.lnk")}])?;
        }
        picker.SetOptions(opts)?;
        if let Err(e)=picker.Show(Some(HWND(w.hwnd()?.0))){
            if e.code().0 as u32==0x800704c7{return Ok(vec![])}
            return Err(e.into())
        }
        let results=picker.GetResults()?;
        let mut paths=vec![];
        for i in 0..results.GetCount()?{
            let name=results.GetItemAt(i)?.GetDisplayName(SIGDN_FILESYSPATH)?;
            let s=name.to_string();
            CoTaskMemFree(Some(name.0.cast()));
            paths.push(PathBuf::from(s?));
        }
        Ok(paths)
    }
}
// A CF_HDROP list permits files from unrelated parent directories. Only copy is offered.
fn file_data(paths:&[PathBuf])->Result<IDataObject>{
    use std::os::windows::ffi::OsStrExt;
    if paths.is_empty()||paths.iter().any(|p|!p.exists()){return Err("有文件已移动或删除，请先移出暂存篮".into())}
    let mut names=Vec::<u16>::new();
    for p in paths{names.extend(p.as_os_str().encode_wide());names.push(0)}
    names.push(0);
    unsafe{
        let obj:IDataObject=SHCreateDataObject(None,None,None)?;
        let offset=std::mem::size_of::<DROPFILES>();
        let mem=GlobalAlloc(GMEM_MOVEABLE|GMEM_ZEROINIT,offset+names.len()*2)?;
        let ptr=GlobalLock(mem) as *mut u8;
        if ptr.is_null(){let _=GlobalFree(Some(mem));return Err("内存不足".into())}
        ptr.cast::<DROPFILES>().write_unaligned(DROPFILES{pFiles:offset as u32,fWide:true.into(),..Default::default()});
        std::ptr::copy_nonoverlapping(names.as_ptr(),ptr.add(offset).cast(),names.len());
        let _=GlobalUnlock(mem);
        let fmt=FORMATETC{cfFormat:15,dwAspect:DVASPECT_CONTENT.0,lindex:-1,tymed:TYMED_HGLOBAL.0 as u32,..Default::default()};
        let medium=STGMEDIUM{tymed:fmt.tymed,u:STGMEDIUM_0{hGlobal:mem},..Default::default()};
        if let Err(e)=obj.SetData(&fmt,&medium,true){let _=GlobalFree(Some(mem));return Err(e.into())}
        Ok(obj)
    }
}
fn export(w:&Win,paths:&[PathBuf])->Result<bool>{
    let _guard=apartment()?;
    let obj=file_data(paths)?;
    let effect=unsafe{SHDoDragDrop(Some(HWND(w.hwnd()?.0)),&obj,None,DROPEFFECT_COPY)?};
    Ok(effect==DROPEFFECT_COPY)
}
pub fn handle(w:&Win,state:&State,op:&str,data:V)->Result<V>{
    let app=w.app_handle();
    match op{
        "close"=>w.close()?,
        "move"=>w.start_dragging()?,
        "min"=>w.minimize()?,
        "pin"=>w.set_always_on_top(data==true)?,
        "open"=>{
            let mut out=load(state)?;
            out["theme"]=state.prefs.lock().unwrap()["character"].clone();
            out["basket"]=json!(*state.basket.lock().unwrap());
            return Ok(out)
        }
        "choose"=>{
            let kind=data.as_str().ok_or("无效类型")?;
            let paths=choose(w,kind)?;
            if kind=="basket"{collect(state,&paths)}
            return Ok(json!(paths.first()))
        }
        "removeFiles"|"dragFiles"=>{
            let paths:Vec<PathBuf>=serde_json::from_value(data)?;
            {let mut b=state.basket.lock().unwrap();
                if op=="removeFiles"{b.retain(|p|!paths.contains(p));return Ok(V::Null)}
                if paths.iter().any(|p|!b.contains(p)){return Err("请重新选择文件".into())}
            }
            return Ok(json!(export(w,&paths)?))
        }
        "launch"=>launch(state,data.as_u64().ok_or("请选择入口")? as usize)?,
        "save"|"remove"=>{
            let mut db=load(state)?;
            let tab=data["tab"].as_str().filter(|t|matches!(*t,"quick"|"phrases")).ok_or("无效分类")?;
            let items=db[tab].as_array_mut().unwrap();
            let index=data["index"].as_u64().map(|n|n as usize);
            if index.is_some_and(|i|i>=items.len()){return Err("请刷新后重试".into())}
            if op=="remove"{items.remove(index.ok_or("请选择项目")?);}
            else{
                let v=&data["item"];
                if v["title"].as_str().is_none_or(|t|t.trim().is_empty()||t.chars().count()>36||t.chars().any(char::is_control))||
                    v["value"].as_str().is_none_or(|t|t.trim().is_empty()||t.chars().count()>4096){return Err("请检查名称和内容".into())}
                if tab=="quick"&&!allowed(v){return Err("请选择有效的应用、文件夹或 HTTP(S) 网址".into())}
                if let Some(i)=index{items[i]=v.clone()}else{items.push(v.clone())}
            }
            config::atomic(&state.file.with_file_name("desk.json"),&db)?;
            if tab=="quick"{let p=state.prefs.lock().unwrap().clone();tray(app,&p)?}
        }
        _=>return Err("操作不可用".into())
    }
    Ok(V::Null)
}
#[test]
fn links_are_scoped(){
    for (s,ok) in [("https://example.com",true),("file:///C:/test",false),("javascript:1",false),("https://test@site.com",false)]{
        assert_eq!(allowed(&json!({"kind":"web","value":s})),ok)
    }
}
#[test]
fn multiple_folders(){
    let _guard=apartment().unwrap();
    let paths=[env::current_exe().unwrap(),env::current_dir().unwrap().join("Cargo.toml")];
    let obj=file_data(&paths).unwrap();
    let fmt=FORMATETC{cfFormat:15,dwAspect:DVASPECT_CONTENT.0,lindex:-1,tymed:TYMED_HGLOBAL.0 as u32,..Default::default()};
    unsafe{
        let mut medium=obj.GetData(&fmt).unwrap();
        let count=DragQueryFileW(HDROP(medium.u.hGlobal.0),u32::MAX,None);
        ReleaseStgMedium(&mut medium);
        assert_eq!(count,2);
    }
}
