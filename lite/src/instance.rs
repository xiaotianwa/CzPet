use std::io;
use std::os::windows::io::{FromRawHandle, OwnedHandle};
use windows_sys::Win32::{
    Foundation::{GetLastError, ERROR_ALREADY_EXISTS},
    System::Threading::CreateMutexW,
    UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK},
};

pub fn acquire() -> io::Result<Option<OwnedHandle>> {
    let name = if cfg!(feature = "verify") {
        r"Local\com.chenze.desktop-pet.lite.verify"
    } else {
        r"Local\com.chenze.desktop-pet.lite"
    };
    acquire_named(name)
}

pub fn acquire_installer() -> io::Result<Option<OwnedHandle>> {
    acquire_named(if cfg!(feature="verify") {r"Local\com.chenze.desktop-pet.lite.verify.setup"}
        else {r"Local\com.chenze.desktop-pet.lite.setup"})
}

fn acquire_named(name: &str) -> io::Result<Option<OwnedHandle>> {
    let wide: Vec<_> = name.encode_utf16().chain([0]).collect();
    // Creation and the existence check are atomic. The last process handle
    // disappearing (even after a crash) destroys the session-local mutex.
    let raw = unsafe { CreateMutexW(std::ptr::null(), 0, wide.as_ptr()) };
    let status = unsafe { GetLastError() };
    if raw.is_null() {
        return Err(io::Error::from_raw_os_error(status as i32));
    }
    let handle = unsafe { OwnedHandle::from_raw_handle(raw) };
    Ok((status != ERROR_ALREADY_EXISTS).then_some(handle))
}

pub fn report_error(error: io::Error) {
    let message: Vec<_> = format!("无法检查桌宠是否已启动。\n{error}\0")
        .encode_utf16()
        .collect();
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            message.as_ptr(),
            windows_sys::core::w!("陈泽桌宠轻量版"),
            MB_OK | MB_ICONERROR,
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Barrier;

    #[test]
    fn simultaneous_launches_keep_one_handle_and_allow_restart() {
        let name = format!(r"Local\chenze.launch.test.{}", std::process::id());
        let start = Barrier::new(12);
        let handles = std::thread::scope(|scope| {
            let threads: Vec<_> = (0..12)
                .map(|_| {
                    scope.spawn(|| {
                        start.wait();
                        acquire_named(&name).unwrap()
                    })
                })
                .collect();
            threads
                .into_iter()
                .filter_map(|t| t.join().unwrap())
                .collect::<Vec<_>>()
        });
        assert_eq!(handles.len(), 1);
        assert!(acquire_named(&name).unwrap().is_none());
        drop(handles);
        assert!(acquire_named(&name).unwrap().is_some());
    }
}
