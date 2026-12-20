#![cfg_attr(not(feature = "verify"), windows_subsystem = "windows")]
use serde_json::{json, Value as V};
use std::{env, fs, path::PathBuf, sync::Mutex, time::Duration};
use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WebviewUrl, WebviewWindow as Win, WebviewWindowBuilder as Builder,
};
mod input;
mod config;
mod extras;
mod desk;
mod snip;
mod install;
mod instance;
mod shortcut;
mod uninstall;
mod upgrade;
type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
#[derive(Default)]
struct State {
    prefs: Mutex<V>,
    message: Mutex<String>,
    basket: Mutex<Vec<PathBuf>>,
    talk: Mutex<String>,
    file: PathBuf,
    installer: Mutex<install::Plan>,
}
fn send(app: &AppHandle, event: &str, value: V) {
    if let Some(p) = app.get_webview_window("pet") {
        let _ = p.eval(format!("window.receive?.('{event}',{value})"));
    }
}
fn screens(app: &AppHandle) -> tauri::Result<V> {
    let mut screens = app.available_monitors()?;
    screens.retain(|s|s.work_area().size.width>0 && s.work_area().size.height>0);
    screens.sort_by_key(|s| (*s.position() != tauri::PhysicalPosition::new(0, 0),s.position().x,s.position().y));
    Ok(V::Array(screens.iter().map(|s|{
  let a=s.work_area();
  json!({"x":s.position().x,"y":s.position().y,"width":s.size().width,"height":s.size().height,"scale":s.scale_factor(),
    "area":{"x":a.position.x,"y":a.position.y,"width":a.size.width,"height":a.size.height}})
 }).collect()))
}
fn startup(set: Option<bool>) -> Result<bool> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    if cfg!(feature = "verify") {
        return Ok(false);
    }
    let user = RegKey::predef(HKEY_CURRENT_USER);
    let path = r"Software\Microsoft\Windows\CurrentVersion\Run";
    let name = "ChenZePetLite";
    let cmd = format!("\"{}\"", env::current_exe()?.display());
    if let Some(enable) = set {
        let run = user.create_subkey(path)?.0;
        if enable {
            run.set_value(name, &cmd)?
        } else if run.get_raw_value(name).is_ok() {
            run.delete_value(name)?
        }
    }
    let active = user
        .open_subkey(path)
        .and_then(|r| r.get_value::<String, _>(name))
        .ok()
        == Some(cmd);
    let denied = user
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run")
        .and_then(|k| k.get_raw_value(name))
        .is_ok_and(|v| matches!(v.bytes.first(), Some(3 | 7)));
    if set == Some(true) && (!active || denied) {
        return Err("系统已禁用开机启动".into());
    }
    Ok(active && !denied)
}
mod popup;
fn tray(app: &AppHandle, p: &V) -> tauri::Result<()> {
    let mark = |x: bool, name: &str| format!("{}{}", if x { "✓ " } else { "    " }, name);
    let gold = p["character"] == "gold";
    let menu = MenuBuilder::new(app)
        .text("settings", "设置中心")
        .text("notes","桌面便签")
        .item(&desk::shortcuts(app)?)
        .text("basket","文件暂存篮")
        .text("snip","截图贴图")
        .text("phrases","常用短语")
        .text("feed",if gold {"投喂玉米"}else{"投喂奶茶"})
        .separator()
        .text("blond", mark(!gold, "小泽"))
        .text("gold", mark(gold, "玉米肠泽泽"))
        .separator()
        .text(
            "paused",
            if p["paused"] == true {
                "恢复键鼠联动"
            } else {
                "暂停键鼠联动"
            },
        )
        .text("top", mark(p["top"] == true, "始终置顶"))
        .text("through", mark(p["through"] == true, "鼠标穿透"))
        .text("home", "回到屏幕右下角")
        .separator()
        .text("quit", "退出桌宠")
        .build()?;
    let title = format!(
        "陈泽桌宠轻量版 · {}{}",
        if gold { "玉米肠泽泽" } else { "小泽" },
        if p["paused"] == true {
            " · 已暂停"
        } else {
            ""
        }
    );
    if let Some(t) = app.tray_by_id("tray") {
        t.set_menu(Some(menu))?;
        t.set_tooltip(Some(title))?
    } else {
        TrayIconBuilder::with_id("tray")
            .icon(tauri::image::Image::from_bytes(include_bytes!(
                "../brand/tray.png"
            ))?)
            .tooltip(title)
            .menu(&menu)
            .show_menu_on_left_click(false)
            .on_tray_icon_event(|t, e| {
                if matches!(
                    e,
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                ) {
                    send(t.app_handle(), "update", json!(["through", false]));
                    if let Some(w) = t.app_handle().get_webview_window("pet") {
                        let _ = w.show();
                    }
                }
            })
            .build(app)?;
    }
    Ok(())
}
fn open_settings(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window("settings") {
        w.unminimize()?;
        w.show()?;
        return w.set_focus();
    }
    let c = app.cursor_position()?;
    let mut b = Builder::new(
        app,
        "settings",
        WebviewUrl::App("renderer/settings.html".into()),
    )
    .title("陈泽桌宠 · 设置中心")
    .decorations(false)
    .inner_size(876., 642.);
    if let Some(mon) = app.monitor_from_point(c.x, c.y)? {
        let s = mon.scale_factor();
        let a = mon.work_area();
        let width = (a.size.width as f64 / s).min(876.);
        let height = (a.size.height as f64 / s).min(642.);
        b = b
            .inner_size(width, height)
            .min_inner_size(width.min(740.), height.min(500.))
            .position(
                (a.position.x as f64 + a.size.width as f64 / 2.) / s - width / 2.,
                (a.position.y as f64 + a.size.height as f64 / 2.) / s - height / 2.,
            );
    }
    b.build()?;
    Ok(())
}
fn place(w: &Win, v: &V) -> tauri::Result<()> {
    let val = |k: &str| v[k].as_i64().unwrap_or(0) as i32;
    let size = tauri::PhysicalSize::new(
        val("width").clamp(1, 4096) as u32,
        val("height").clamp(1, 4096) as u32,
    );
    let pos = tauri::PhysicalPosition::new(val("x"), val("y"));
    if w.outer_position()? != pos {
        w.set_position(pos)?
    }
    if w.inner_size()? != size {
        w.set_size(size)?
    }
    Ok(())
}
fn clear(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("bubble") {
        let _ = w.destroy();
    }
}
fn bubble(app: &AppHandle, v: &V) -> tauri::Result<()> {
    clear(app);
    let side = if v["below"] == true { "below" } else { "above" };
    let query = format!(
        "?kind={}&theme={}&side={side}&tail={}",
        v["kind"].as_str().unwrap(),
        v["theme"].as_str().unwrap(),
        v["tail"]
    );
    let w = Builder::new(
        app,
        "bubble",
        WebviewUrl::App("renderer/reminder.html".into()),
    )
    .initialization_script(format!("history.replaceState(null,'','{query}')"))
    .decorations(false)
    .shadow(false)
    .transparent(true)
    .skip_taskbar(true)
    .focused(false)
    .focusable(false)
    .visible(false)
    .always_on_top(v["top"] == true)
    .resizable(false)
    .inner_size(212., 78.)
    .build()?;
    w.set_ignore_cursor_events(true)?;
    place(&w, v)
}
fn publish(app: &AppHandle, w: &Win, state: &State, mut v: V) -> Result<()> {
    let old = state.prefs.lock().unwrap().clone();
    if old["top"] != v["top"] {
        w.set_always_on_top(v["top"] == true)?
    }
    if old["through"] != v["through"] {
        w.set_ignore_cursor_events(v["through"] == true)?
    }
    if ["character", "through", "paused", "top"]
        .iter()
        .any(|&k| old[k] != v[k])
    {
        tray(app, &v)?
    }
    if old["character"]!=v["character"] {if let Some(d)=app.get_webview_window("desk"){let _=d.eval("window.reloadDesk?.()");}}
    input::configure(&v);
    let mut stored = v.clone();
    for k in ["error", "startup", "timing"] {
        stored.as_object_mut().unwrap().remove(k);
    }
    if (old.is_null() || old["error"] != "" || old.as_object().is_none_or(|prev|
        stored.as_object().unwrap().iter().any(|(k,x)| prev.get(k)!=Some(x))
        || prev.get("x") != stored.get("x") || prev.get("y") != stored.get("y")))
        && config::save(&state.file, &stored).is_err()
    {
        v["error"] = json!("保存失败，请检查目录的写入权限")
    }
    *state.prefs.lock().unwrap() = v.clone();
    if let Some(s) = app.get_webview_window("settings") {
        s.eval(format!("window.syncState?.({v})"))?
    }
    Ok(())
}
fn handle(w: Win, op: &str, data: V) -> Result<V> {
    let app = w.app_handle();
    let state = app.state::<State>();
    #[cfg(feature = "verify")]
    if op == "report" {
        return verify::report(app, data);
    }
    match (w.label(), op) {
        ("desk",_)=>return desk::handle(&w,&state,op,data),
        (label,_) if label.starts_with("snip-")=>return snip::handle(&w,op,data),
        ("bubble","talkText")=>return Ok(state.talk.lock().unwrap().clone().into()),
        ("notes",_)|("pet","nextNote"|"notifyNote")|("bubble","noteText")=>
            return extras::handle(&w,&state,op,data),
        ("settings" | "setup", "move") => w.start_dragging()?,
        ("setup", _) => return install::handle(&w, &mut state.installer.lock().unwrap(), op, data),
        ("settings", "read") => return Ok(state.prefs.lock().unwrap().clone()),
        ("settings", "releases") => {
            use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
            use std::ptr::null;
            let status = unsafe {
                ShellExecuteW(std::ptr::null_mut(),windows_sys::w!("open"),
                    windows_sys::w!("https://github.com/xiaotianwa/CzPet/releases/latest"),
                    null(),null(),SW_SHOWNORMAL)
            };
            if status as isize <= 32 { return Err("无法打开默认浏览器".into()) }
        }
        ("settings", "forward") => send(app, "update", data),
        ("settings", "action") => match data.as_str().unwrap_or("") {
            "min" => w.minimize()?,
            "close" => w.close()?,
            "quit" => app.exit(0),
            a => send(app, "update", json!([a])),
        },
        ("pet", "init") => {
            let legacy = !state.file.exists() && !state.file.with_extension("bak").exists()
                && !cfg!(feature = "verify");
            let file = if legacy {
                PathBuf::from(env::var_os("APPDATA").unwrap())
                    .join("chenze-desktop-pet/settings.json")
            } else {
                state.file.clone()
            };
            let prefs = config::load(&file)
                .unwrap_or_else(|| {
                    let id = fs::read_to_string(file.with_file_name("character.txt"))
                        .unwrap_or_default();
                    json!({"character":id.trim()})
                });
            let c = app.cursor_position()?;
            return Ok(
                json!({"screens":screens(app)?,"cursor":{"x":c.x,"y":c.y},"legacy":legacy,"prefs":prefs,"startup":startup(None).unwrap_or(false)}),
            );
        }
        ("pet", "publish") => publish(app, &w, &state, data)?,
        ("pet", "dragTracking") => input::drag(data == true),
        ("pet", "startup") => return Ok(json!(startup(Some(data == true))?)),
        ("pet", "menu") => popup::show(app)?,
        ("popup", _) => return popup::handle(&w, op, data),
        ("pet", "bounds") => place(&w, &data)?,
        ("pet", "clear") => clear(app),
        ("pet", "bubble") => {
            if w.is_visible()? {
                *state.talk.lock().unwrap()=data["text"].as_str().unwrap_or_default().to_owned();
                bubble(app, &data)?
            }
        }
        ("pet" | "bubble", "show") => {
            w.show()?;
            #[cfg(feature = "verify")]
            verify::shown(&w)?;
        }
        _ => return Err("未知请求".into()),
    }
    Ok(V::Null)
}
#[tauri::command]
async fn host(window: Win, op: String, data: V) -> std::result::Result<V, String> {
    // File staging and waiting for the previous process must not block the UI.
    if window.label() == "setup" && op == "install" {
        return tauri::async_runtime::spawn_blocking(move || {
            handle(window, &op, data).map_err(|e| e.to_string())
        }).await.map_err(|e| e.to_string())?;
    }
    // Keep native window operations ordered even when multiple events arrive together.
    let (tx, rx) = std::sync::mpsc::channel();
    let app = window.app_handle().clone();
    app.run_on_main_thread(move || {
        let _ = tx.send(handle(window, &op, data).map_err(|e| e.to_string()));
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}
fn monitor(app: AppHandle) {
    std::thread::spawn(move || {
        let mut prev = screens(&app).ok();
        let mut hidden = false;
        let mut last = std::time::SystemTime::now();
        while let Some(w) = app.get_webview_window("pet") {
            std::thread::sleep(Duration::from_secs(1));
            if last.elapsed().unwrap_or_default().as_secs() > 3 {
                send(&app, "wake", V::Null)
            }
            last = std::time::SystemTime::now();
            let current = screens(&app).ok().filter(|v|v[0].is_object());
            if current != prev && current.is_some() {
                send(&app, "monitor", current.clone().unwrap());
                prev = current
            }
            let full = app.state::<State>().prefs.lock().unwrap()["fullscreen"] == true;
            let mut mode = 0;
            let hide =
                full && unsafe {
                    windows_sys::Win32::UI::Shell::SHQueryUserNotificationState(&mut mode) == 0
                } && matches!(mode, 2..=4);
            if hidden != hide && (if hide { w.hide() } else { w.show() }).is_ok() {
                hidden = hide;
                input::hidden(hide);
                send(&app, "visibility", json!(hide));
            }
        }
    });
}
#[cfg(feature = "verify")]
mod verify;
fn installer_stem(name: &str) -> bool {
    let mut stem = name.trim_end();
    while let Some((base, suffix)) = stem.strip_suffix(')').and_then(|s|s.rsplit_once('(')) {
        if suffix.is_empty() || !suffix.bytes().all(|b|b.is_ascii_digit()) {break}
        stem = base.trim_end();
    }
    stem.to_ascii_lowercase().ends_with("-setup")
}
#[test]
fn downloaded_installer_names() {
    for name in ["ChenZePetLite-Setup","ChenZePetLite-Setup (1)","ChenZePetLite-SETUP(22) (3)"] {
        assert!(installer_stem(name));
    }
    for name in ["ChenZePetLite","ChenZePetLite (1)","demo-Setup backup","demo-Setup (portable)"] {
        assert!(!installer_stem(name));
    }
}
fn main() {
    if env::args_os().any(|a| a == "--uninstall") {
        uninstall::run();
        return;
    }
    let installing = env::args_os().any(|a| a == "--install")
        || env::current_exe()
            .ok()
            .and_then(|p| p.file_stem().map(|s| s.to_string_lossy().to_lowercase()))
            .is_some_and(|s| installer_stem(&s));
    // Keep the handle alive for the whole event loop, before starting any WebViews.
    let _instance = if installing {
        None
    } else {
        match instance::acquire() {
            Ok(Some(handle)) => Some(handle),
            Ok(None) => return,
            Err(error) => {
                instance::report_error(error);
                return;
            }
        }
    };
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![host,snip::pixels])
        .on_menu_event(|app, e| {
            let id = e.id().as_ref();
            if desk::menu(app,id){return}
            match id {
                "notes"=>{let _=extras::open(app);}
                "feed"=>send(app,"feed",V::Null),
                "quit" => app.exit(0),
                "settings" => {
                    let _ = open_settings(app);
                }
                "gold" | "blond" => send(app, "update", json!(["character", id])),
                "top" | "paused" | "through" => send(app, "toggle", json!(id)),
                "home" => send(app, "update", json!(["home"])),
                _ => {
                    if let Ok(n) = id.parse::<u32>() {
                        send(app, "update", json!(["size", n]))
                    }
                }
            }
        })
        .setup(move |app| {
            let dir = if cfg!(feature = "verify") {
                env::current_dir()?
                    .join(".build")
                    .join(format!("test-{}", std::process::id()))
            } else {
                app.path().app_config_dir()?
            };
            fs::create_dir_all(&dir)?;
            app.manage(State {
                file: dir.join("settings.json"),
                ..Default::default()
            });
            if installing {
                #[cfg(feature = "verify")]
                verify::prepare_upgrade(app.handle())?;
                let _setup =
                    Builder::new(app, "setup", WebviewUrl::App("installer/index.html".into()))
                        .decorations(false)
                        .resizable(false)
                        .title("陈泽桌宠轻量版 · 安装")
                        .inner_size(800., 486.)
                        .center()
                        .build()?;
                #[cfg(feature = "verify")]
                verify::wizard(&_setup);
            } else {
                let pet = Builder::new(app, "pet", WebviewUrl::App("renderer/index.html".into()))
                    .decorations(false)
                    .transparent(true)
                    .shadow(false)
                    .resizable(false)
                    .skip_taskbar(true)
                    .focused(false)
                    .visible(false)
                    .inner_size(211., 211.)
                    .title("陈泽桌宠轻量版")
                    .initialization_script(
                        "window.addEventListener('error',e=>console.error(e.message))",
                    )
                    .build()?;
                let handle = app.handle().clone();
                desk::accept_drops(&pet);
                pet.on_window_event(move |e| {
                    if matches!(e, tauri::WindowEvent::CloseRequested { .. }) {
                        handle.exit(0)
                    }
                });
                if !cfg!(feature = "verify") {
                    input::listen(app.handle().clone());
                    monitor(app.handle().clone());
                }
                #[cfg(feature = "verify")]
                verify::watch(&pet);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("无法启动陈泽桌宠");
}
