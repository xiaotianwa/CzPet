use super::*;
use std::sync::atomic::{AtomicU32,Ordering};
use windows_sys::Win32::Graphics::Gdi::*;
use std::ptr::null_mut;
static ID:AtomicU32=AtomicU32::new(0);

pub fn open(app:&AppHandle)->Result<()>{
    let p=app.cursor_position()?;
    let m=app.monitor_from_point(p.x,p.y)?.ok_or("未找到屏幕")?;
    let id=format!("snip-{}",ID.fetch_add(1,Ordering::Relaxed));
    let w=Builder::new(app,id,WebviewUrl::App("renderer/snip.html".into()))
        .title("桌面贴图").transparent(true).decorations(false).shadow(false)
        .skip_taskbar(true).always_on_top(true).resizable(false).visible(false)
        .build()?;
    w.set_position(*m.position())?;
    w.set_size(*m.size())?;
    w.show()?;w.set_focus()?;Ok(())
}

fn grab(x:i32,y:i32,width:i32,height:i32)->Result<Vec<u8>>{
    if width<1||height<1||width as i64*height as i64>40_000_000{return Err("选区过大或无效".into())}
    let mut bytes=vec![0u8;width as usize*height as usize*4];
    unsafe{
        let screen=GetDC(null_mut());
        if screen.is_null(){return Err("无法读取屏幕".into())}
        let dc=CreateCompatibleDC(screen);
        let bitmap=CreateCompatibleBitmap(screen,width,height);
        let mut ok=false;
        if !dc.is_null()&&!bitmap.is_null(){
            let old=SelectObject(dc,bitmap);
            let copied=BitBlt(dc,0,0,width,height,screen,x,y,SRCCOPY|CAPTUREBLT);
            SelectObject(dc,old);
            let mut info=BITMAPINFO::default();
            info.bmiHeader.biSize=std::mem::size_of::<BITMAPINFOHEADER>() as u32;
            info.bmiHeader.biWidth=width;
            info.bmiHeader.biHeight=-height;
            info.bmiHeader.biPlanes=1;
            info.bmiHeader.biBitCount=32;
            ok=copied!=0 && GetDIBits(dc,bitmap,0,height as u32,bytes.as_mut_ptr().cast(),&mut info,DIB_RGB_COLORS)==height;
        }
        if !bitmap.is_null(){DeleteObject(bitmap);}
        if !dc.is_null(){DeleteDC(dc);}
        ReleaseDC(null_mut(),screen);
        if !ok{return Err("截图失败，请重新框选".into())}
    }
    for p in bytes.chunks_exact_mut(4){p.swap(0,2);p[3]=255}
    Ok(bytes)
}

#[tauri::command]
pub async fn pixels(window:Win,x:i32,y:i32,width:i32,height:i32)->std::result::Result<tauri::ipc::Response,String>{
    if !window.label().starts_with("snip-"){return Err("无效窗口".into())}
    let task=move||->Result<Vec<u8>>{
        let size=window.inner_size()?;
        let pos=window.inner_position()?;
        if x<0||y<0||x.saturating_add(width)>size.width as i32||y.saturating_add(height)>size.height as i32{
            return Err("选区超出屏幕".into())
        }
        window.hide()?;
        std::thread::sleep(Duration::from_millis(75));
        let result=grab(pos.x+x,pos.y+y,width,height);
        if result.is_err(){window.show()?}
        result
    };
    tauri::async_runtime::spawn_blocking(task).await.map_err(|e|e.to_string())?
        .map(tauri::ipc::Response::new).map_err(|e|e.to_string())
}

pub fn handle(w:&Win,op:&str,v:V)->Result<V>{
    match op{
        "close"=>w.close()?,
        "move"=>w.start_dragging()?,
        "theme"=>return Ok(w.state::<State>().prefs.lock().unwrap()["character"].clone()),
        "resize"=>{
            let mut pos=w.outer_position()?;
            pos.x+=v["dx"].as_i64().unwrap_or(0) as i32;
            pos.y+=v["dy"].as_i64().unwrap_or(0) as i32;
            let width=v["width"].as_u64().unwrap_or_default().clamp(1,16384) as u32;
            let height=v["height"].as_u64().unwrap_or_default().clamp(1,16384) as u32;
            if let Some(m)=w.current_monitor()?{
                let a=m.work_area();
                pos.x=pos.x.clamp(a.position.x,a.position.x+(a.size.width as i32-width as i32).max(0));
                pos.y=pos.y.clamp(a.position.y,a.position.y+(a.size.height as i32-height as i32).max(0));
            }
            w.set_size(tauri::PhysicalSize::new(width,height))?;
            w.set_position(pos)?;
            if !w.is_visible()?{w.show()?;w.set_focus()?}
        }
        _=>return Err("操作不可用".into())
    }
    Ok(V::Null)
}
