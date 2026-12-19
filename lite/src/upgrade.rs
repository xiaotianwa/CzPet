use crate::{shortcut, uninstall, Result};
use std::{
    ffi::OsString,
    os::windows::{ffi::OsStringExt, io::{AsRawHandle, FromRawHandle, OwnedHandle}},
    path::{Path, PathBuf}, ptr::null_mut,
};
use windows::{core::HSTRING, Win32::Storage::FileSystem::{
    GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
}};
use windows_sys::Win32::{
    Foundation::{HWND, WAIT_OBJECT_0},
    System::Threading::*,
    UI::WindowsAndMessaging::*,
};
use winreg::{enums::HKEY_CURRENT_USER, RegKey};

pub const EXE: &str = "ChenZePetLite.exe";
const FOLDER: &str = "ChenZePetLite";

pub fn destination(parent: PathBuf) -> PathBuf {
    if parent.file_name().is_some_and(|s| s.eq_ignore_ascii_case(FOLDER)) {
        parent
    } else {
        parent.join(FOLDER)
    }
}

// Read the version resource without loading or executing the candidate application.
pub fn version(path: &Path) -> Option<String> {
    if !path.symlink_metadata().ok()?.is_file() { return None; }
    let file = HSTRING::from(path.as_os_str());
    unsafe {
        let size = GetFileVersionInfoSizeW(&file, None);
        if size == 0 { return None; }
        let mut block = vec![0u32; size.div_ceil(4) as usize];
        GetFileVersionInfoW(&file, None, size, block.as_mut_ptr().cast()).ok()?;
        let query = |key: &str| {
            let mut ptr = null_mut();
            let mut len = 0;
            if !VerQueryValueW(block.as_ptr().cast(), &HSTRING::from(key), &mut ptr, &mut len)
                .as_bool() || ptr.is_null() || len == 0 { return None; }
            Some((ptr.cast::<u16>(), len as usize))
        };
        let (lang, bytes) = query(r"\VarFileInfo\Translation")?;
        if bytes < 4 { return None; }
        let table = format!("{:04x}{:04x}", *lang, *lang.add(1));
        let field = |name: &str| {
            let (ptr, count) = query(&format!(r"\StringFileInfo\{table}\{name}"))?;
            String::from_utf16(std::slice::from_raw_parts(ptr, count - 1)).ok()
        };
        if field("ProductName")? != "陈泽桌宠轻量版" || field("CompanyName")? != "chenze" {
            return None;
        }
        field("ProductVersion")
    }
}

pub fn numbers(version: &str) -> Option<[u32; 3]> {
    let mut parts = version.split('.');
    let value = [parts.next()?.parse().ok()?, parts.next()?.parse().ok()?, parts.next()?.parse().ok()?];
    parts.next().is_none().then_some(value)
}

fn candidate(path: PathBuf) -> Option<PathBuf> {
    let dir = path.parent()?;
    if !path.is_absolute() || !path.file_name()?.eq_ignore_ascii_case(EXE)
        || !dir.file_name()?.eq_ignore_ascii_case(FOLDER) { return None; }
    version(&path)?;
    Some(dir.to_owned())
}

pub fn discover(default: PathBuf, desktop: Option<&Path>) -> PathBuf {
    let user = RegKey::predef(HKEY_CURRENT_USER);
    let registered = user.open_subkey(uninstall::KEY)
        .and_then(|k| k.get_value::<String, _>("InstallLocation")).ok();
    registered.and_then(|dir| candidate(Path::new(&dir).join(EXE)))
        // Early releases didn't create an uninstall entry.
        .or_else(|| shortcut::installed_target(desktop?).and_then(candidate))
        .or_else(|| {
            let command: String = user.open_subkey(uninstall::RUN).ok()?.get_value("ChenZePetLite").ok()?;
            candidate(PathBuf::from(command.trim_matches('"')))
        })
        .or_else(|| running().into_iter().find_map(|p| candidate(p.path)))
        .unwrap_or(default)
}

struct Pet {
    window: HWND,
    pid: u32,
    process: OwnedHandle,
    path: PathBuf,
}

// Include hidden pet windows. The settings window and installer have different titles.
fn running() -> Vec<Pet> {
    let mut result = Vec::new();
    unsafe {
        let mut window = null_mut();
        loop {
            window = FindWindowExW(null_mut(), window, std::ptr::null(), windows_sys::w!("陈泽桌宠轻量版"));
            if window.is_null() { break; }
            let mut pid = 0;
            GetWindowThreadProcessId(window, &mut pid);
            if pid == 0 || pid == std::process::id() { continue; }
            let raw = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_SYNCHRONIZE, 0, pid);
            if raw.is_null() { continue; }
            let process = OwnedHandle::from_raw_handle(raw);
            let mut buf = vec![0u16; 32768];
            let mut len = buf.len() as u32;
            if QueryFullProcessImageNameW(raw, 0, buf.as_mut_ptr(), &mut len) == 0 { continue; }
            let path = PathBuf::from(OsString::from_wide(&buf[..len as usize]));
            result.push(Pet { window, pid, process, path });
        }
    }
    result
}

pub fn close_previous(target: &Path) -> Result<()> {
    let target = target.canonicalize()?;
    for pet in running() {
        if pet.path.canonicalize().ok().as_ref() != Some(&target) { continue; }
        unsafe {
            let process = pet.process.as_raw_handle();
            let mut pid = 0;
            GetWindowThreadProcessId(pet.window, &mut pid);
            if pid != pet.pid || WaitForSingleObject(process, 0) == WAIT_OBJECT_0 { continue; }
            if PostMessageW(pet.window, WM_CLOSE, 0, 0) == 0
                || WaitForSingleObject(process, 6000) != WAIT_OBJECT_0 {
                return Err("旧版未能正常退出，原文件已保留。请从托盘退出桌宠后重试。".into());
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn no_extra_folder() {
        let parent = PathBuf::from(r"E:\自定义 目录");
        let dir = parent.join(FOLDER);
        assert_eq!(destination(parent), dir);
        assert_eq!(destination(dir.clone()), dir);
        let nested = dir.join(FOLDER);
        assert_eq!(destination(nested.clone()), nested);
    }

    #[test]
    fn compare_versions_numerically() {
        assert!(numbers("1.0.10") > numbers("1.0.2"));
        assert_eq!(numbers("unknown"), None);
    }

    #[test]
    fn reject_unrelated_files() {
        let other = PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32/notepad.exe");
        assert!(version(&other).is_none());
        assert!(candidate(PathBuf::from(r"Downloads\ChenZePetLite.exe")).is_none());
    }

    #[test]
    #[ignore = "read-only check against a local installation"]
    fn inspect_local_installation() {
        let found = discover(PathBuf::new(), None);
        println!("Located {:?} {:?}", found, version(&found.join(EXE)));
        for p in running() { println!("Pet window {} {:?}", p.pid, p.path); }
        assert!(version(&found.join(EXE)).is_some());
    }
}
