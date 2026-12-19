use super::*;
use std::mem::size_of;
use std::ptr::null_mut;
use std::sync::atomic::{AtomicU32, Ordering::*};
use windows_sys::Win32::UI::{Input::*, WindowsAndMessaging::*};
static MODE: AtomicU32 = AtomicU32::new(0);
pub fn configure(p: &V) {
    let flags = if p["paused"] == true {
        0
    } else {
        (p["keys"] == true) as u32 + 2 * ((p["mouse"] == true) as u32)
    };
    MODE.try_update(SeqCst, SeqCst, |m| {
        if m & 3 == flags {
            None
        } else {
            Some((m & !3).wrapping_add(4) | flags)
        }
    })
    .ok();
}
fn scan(n: u16, extended: bool) -> u16 {
    match (n, extended) {
        (69, _) => 69,
        (72 | 75 | 77 | 80, true) => 0xe000 | n,
        (_, true) => 0xe00 | n,
        _ => n,
    }
}
pub fn listen(app: AppHandle) {
    let handle = app.clone();
    std::thread::spawn(move || {
        let mut prev = None;
        loop {
            std::thread::sleep(Duration::from_millis(12));
            if let Ok(c) = handle.cursor_position() {
                if Some(c) != prev {
                    prev = Some(c);
                    send(&handle, "track", json!({"x":c.x,"y":c.y}))
                }
            }
        }
    });
    std::thread::spawn(move || unsafe {
        // An independent message-only window receives device transitions. Never translate text.
        let hwnd = CreateWindowExW(
            0,
            windows_sys::w!("STATIC"),
            std::ptr::null(),
            0,
            0,
            0,
            0,
            0,
            HWND_MESSAGE,
            null_mut(),
            null_mut(),
            std::ptr::null(),
        );
        let devices = [2, 6].map(|usage| RAWINPUTDEVICE {
            usUsagePage: 1,
            usUsage: usage,
            dwFlags: RIDEV_INPUTSINK,
            hwndTarget: hwnd,
        });
        if hwnd.is_null()
            || RegisterRawInputDevices(devices.as_ptr(), 2, size_of::<RAWINPUTDEVICE>() as u32) == 0
        {
            std::thread::sleep(Duration::from_secs(2));
            send(&app, "error", json!("键鼠联动不可用"));
            return;
        }
        let slots: Vec<u16> = serde_json::from_str(include_str!("../slots.json")).unwrap();
        let mut held = Vec::new();
        let mut last_mode = 0;
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            let mode = MODE.load(SeqCst);
            if last_mode != mode {
                held.clear();
                last_mode = mode
            }
            if msg.message == WM_INPUT {
                let mut raw = RAWINPUT::default();
                let mut bytes = size_of::<RAWINPUT>() as u32;
                if GetRawInputData(
                    msg.lParam as _,
                    RID_INPUT,
                    (&mut raw as *mut RAWINPUT).cast(),
                    &mut bytes,
                    size_of::<RAWINPUTHEADER>() as u32,
                ) != u32::MAX
                {
                    if raw.header.dwType == RIM_TYPEKEYBOARD && mode & 1 != 0 {
                        let k = raw.data.keyboard;
                        let code = scan(k.MakeCode, k.Flags & 2 != 0);
                        if let Some(slot) = slots.iter().position(|c| *c == code) {
                            let down = k.Flags & 1 == 0;
                            if down != held.contains(&slot) {
                                if down {
                                    held.push(slot)
                                } else {
                                    held.retain(|&x| x != slot)
                                }
                                send(
                                    &app,
                                    "activity",
                                    json!({"type":if down{"key-down"}else{"key-up"},"slot":slot,"held":held}),
                                );
                            }
                        }
                    } else if raw.header.dwType == RIM_TYPEMOUSE {
                        let b = raw.data.mouse.Anonymous.Anonymous;
                        let f = b.usButtonFlags;
                        if f & 3 != 0 {
                            send(&app, "track", json!({"x":msg.pt.x,"y":msg.pt.y}))
                        }
                        for i in 0..6 {
                            if f & (1 << i) != 0 && (mode & 2 != 0 || i == 1) {
                                send(
                                    &app,
                                    "activity",
                                    json!({"type":if i%2==0{"mouse-down"}else{"mouse-up"},"button":1+i/2}),
                                );
                            }
                        }
                        if f & 1024 != 0 && mode & 2 != 0 {
                            send(
                                &app,
                                "activity",
                                json!({"type":"wheel","direction":-(b.usButtonData as i16).signum()}),
                            )
                        }
                    }
                }
            }
            DispatchMessageW(&msg);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn devices_match_all_keyboard_slots() {
        let slots: Vec<u16> = serde_json::from_str(include_str!("../slots.json")).unwrap();
        assert_eq!(slots.len(), 103);
        for &code in &slots {
            assert_eq!(scan(code & 255, code > 255), code);
        }
        assert_eq!(scan(0x1c, true), 3612);
        assert_eq!(scan(0x48, true), 57416);
        assert_eq!(scan(0x48, false), 72);
        assert_eq!(scan(0x1d, true), 3613);
    }
    #[test]
    fn privacy_switches() {
        for (keys, mouse, paused, expected) in [
            (true, true, false, 3),
            (false, true, false, 2),
            (true, false, false, 1),
            (true, true, true, 0),
        ] {
            configure(&json!({"keys":keys,"mouse":mouse,"paused":paused}));
            assert_eq!(MODE.load(SeqCst) & 3, expected);
        }
    }
}
