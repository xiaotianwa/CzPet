use super::Result;
use std::path::{Path, PathBuf};
use windows::{
    core::{Interface, HSTRING},
    Win32::{
        System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile,
            CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STGM_READ},
        UI::Shell::{IShellLinkW, ShellLink},
    },
};

struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) { unsafe { CoUninitialize() } }
}

fn target_of(path: &Path) -> Result<PathBuf> {
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        link.cast::<IPersistFile>()?.Load(&HSTRING::from(path.as_os_str()), STGM_READ)?;
        let mut buf = [0u16; 32768];
        link.GetPath(&mut buf, std::ptr::null_mut(), 0)?;
        let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        Ok(PathBuf::from(String::from_utf16(&buf[..end])?))
    }
}

pub fn create(desktop: &Path, target: &Path) -> Result<PathBuf> {
    if !target.is_file() { return Err("未找到已安装的桌宠".into()); }
    unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()? };
    let _apartment = Apartment;
    std::fs::create_dir_all(desktop)?;
    for n in 1..=99 {
        let name = if n == 1 { "陈泽桌宠轻量版.lnk".to_owned() }
            else { format!("陈泽桌宠轻量版 ({n}).lnk") };
        let path = desktop.join(name);
        if path.try_exists()? {
            if path.symlink_metadata()?.file_type().is_symlink() { continue; }
            let Ok(old) = target_of(&path) else {continue};
            if !old.file_name().is_some_and(|v|v.eq_ignore_ascii_case("ChenZePetLite.exe")) {
                continue;
            }
        }
        unsafe {
            let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
            let exe = HSTRING::from(target.as_os_str());
            link.SetPath(&exe)?;
            link.SetWorkingDirectory(&HSTRING::from(target.parent().unwrap().as_os_str()))?;
            link.SetIconLocation(&exe, 0)?;
            link.SetDescription(windows::core::w!("启动陈泽桌宠轻量版"))?;
            link.cast::<IPersistFile>()?.Save(&HSTRING::from(path.as_os_str()), true)?;
        }
        if target_of(&path)?.canonicalize()? != target.canonicalize()? {
            return Err("快捷方式目标校验失败".into());
        }
        return Ok(path);
    }
    Err("同名快捷方式过多".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn create_repair_and_respect_conflicts() {
        let base=std::env::temp_dir().join(format!("czpet-links-{}-{}",std::process::id(),
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        let desk=base.join("中文 桌面");
        let old=base.join("旧版/ChenZePetLite.exe");
        let new=base.join("新 文件夹/ChenZePetLite.exe");
        let other=base.join("other.exe");
        for p in [&old,&new,&other] {
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p,[]).unwrap();
        }
        let first=create(&desk,&old).unwrap();
        std::fs::remove_file(&old).unwrap();
        assert_eq!(first,create(&desk,&new).unwrap());
        assert_eq!(first,create(&desk,&new).unwrap());
        std::fs::remove_file(&first).unwrap();
        assert_eq!(first,create(&desk,&other).unwrap());
        let original=std::fs::read(&first).unwrap();
        assert_ne!(first,create(&desk,&new).unwrap());
        assert_eq!(std::fs::read(&first).unwrap(),original);
        std::fs::remove_dir_all(base).unwrap();
    }
}
