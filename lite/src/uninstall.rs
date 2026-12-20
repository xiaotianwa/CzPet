use crate::{instance,Result};
use std::{env,fs,path::Path,process::Command,os::windows::process::CommandExt};
use windows_sys::Win32::UI::WindowsAndMessaging::*;
use winreg::{RegKey,enums::HKEY_CURRENT_USER};

pub(crate) const KEY:&str=r"Software\Microsoft\Windows\CurrentVersion\Uninstall\ChenZePetLite";
pub(crate) const RUN:&str=r"Software\Microsoft\Windows\CurrentVersion\Run";

fn register_at(key:&str,exe:&Path) -> Result<()> {
    let user=RegKey::predef(HKEY_CURRENT_USER);
    let (k,_)=user.create_subkey(key)?;
    k.set_value("DisplayName",&"陈泽桌宠轻量版")?;
    k.set_value("DisplayVersion",&env!("CARGO_PKG_VERSION"))?;
    k.set_value("DisplayIcon",&exe.as_os_str())?;
    k.set_value("InstallLocation",&exe.parent().ok_or("安装路径无效")?.as_os_str())?;
    k.set_value("EstimatedSize",&(fs::metadata(exe)?.len().div_ceil(1024) as u32))?;
    k.set_value("NoModify",&1u32)?;
    k.set_value("NoRepair",&1u32)?;
    k.set_value("UninstallString",&format!("\"{}\" --uninstall",exe.display()))?;
    Ok(())
}
pub fn register(exe:&Path) -> Result<()> {
    if cfg!(feature="verify") {return Ok(())}
    let user=RegKey::predef(HKEY_CURRENT_USER);
    let names=["DisplayName","DisplayVersion","DisplayIcon","InstallLocation","EstimatedSize",
        "NoModify","NoRepair","UninstallString"];
    let mut previous=Vec::new();
    match user.open_subkey(KEY) {
        Ok(k)=>for name in names {
            let value=match k.get_raw_value(name) {
                Ok(v)=>Some(v),
                Err(e) if e.kind()==std::io::ErrorKind::NotFound=>None,
                Err(e)=>return Err(e.into()),
            };
            previous.push((name,value));
        },
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>{},
        Err(e)=>return Err(e.into()),
    }
    if let Err(error)=register_at(KEY,exe) {
        if previous.is_empty() {
            if user.open_subkey(KEY).is_ok(){user.delete_subkey(KEY)?;}
        } else {
            let (k,_)=user.create_subkey(KEY)?;
            for (name,value) in previous {
                if let Some(v)=value {k.set_raw_value(name,&v)?;}
                else if k.get_raw_value(name).is_ok() {k.delete_value(name)?;}
            }
        }
        return Err(error);
    }
    Ok(())
}

fn message(text:&str,flags:u32)->i32 {
    let text:Vec<u16>=text.encode_utf16().chain([0]).collect();
    unsafe {MessageBoxW(std::ptr::null_mut(),text.as_ptr(),windows_sys::w!("卸载陈泽桌宠轻量版"),flags)}
}

// The installed image is locked until this process exits. Only pass literal
// paths to the fixed cleanup routine. It never recursively deletes folders.
fn cleanup(exe:&Path, key:&str, run:&str, remove_settings:bool)->Result<Command>{
    let system=std::path::PathBuf::from(env::var_os("SystemRoot").ok_or("无法定位 Windows")?);
    let mut helper=Command::new(system.join(r"System32\WindowsPowerShell\v1.0\powershell.exe"));
    helper.current_dir(&system).creation_flags(0x08000000)
        .args(["-NoProfile","-NonInteractive","-STA","-Command",include_str!("uninstall.ps1")])
        .env("CZ_EXE",exe).env("CZ_REG",key).env("CZ_RUN",run)
        .env("CZ_PARENT",std::process::id().to_string())
        .env("CZ_PREFS", if remove_settings {"remove"}else{"keep"})
        .env_remove("CZ_TEST_ROOT");
    Ok(helper)
}
fn execute()->Result<()>{
    if cfg!(feature="verify"){return Err("验证版本不能卸载正式版本".into())}
    let exe=env::current_exe()?;
    let entry=RegKey::predef(HKEY_CURRENT_USER).open_subkey(KEY)?;
    let location:String=entry.get_value("InstallLocation")?;
    if !exe.file_name().is_some_and(|s|s.eq_ignore_ascii_case("ChenZePetLite.exe"))
        || exe.parent()!=Some(Path::new(&location)) {
        return Err("此程序与当前安装目录不符，已取消卸载。".into())
    }
    let _guard=instance::acquire()?.ok_or("请先从系统托盘退出桌宠，再卸载。")?;
    let choice=message(&format!("即将卸载 {}\n\n是否保留设置、便签、快捷入口和短语？\n\n是：卸载并保留本地数据\n否：卸载并删除轻量版本地数据\n取消：不做更改",exe.display()),
        MB_YESNOCANCEL|MB_ICONQUESTION|MB_DEFBUTTON3);
    if choice==IDYES || choice==IDNO{
        cleanup(&exe,KEY,RUN,choice==IDNO)?.spawn()?;
    }
    Ok(())
}
pub fn run(){
    if let Err(e)=execute(){ message(&e.to_string(),MB_ICONERROR|MB_OK); }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn remove_only_our_files_and_entries()->Result<()> {
        let id=format!("CzPetTest-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)?.as_nanos());
        let base=env::temp_dir().join(&id);
        let desk=base.join("Desktop");
        let dir=base.join("安装 测试").join("ChenZePetLite");
        let exe=dir.join("ChenZePetLite.exe");
        let other=dir.join("保留.txt");
        let prefs=base.join("settings.json");
        let key=format!(r"Software\{}\Uninstall",id);
        let run=format!(r"Software\{}\Run",id);
        let user=RegKey::predef(HKEY_CURRENT_USER);
        fs::create_dir_all(&dir)?;
        fs::write(&other,b"keep")?;
        for remove in [false,true] {
            fs::write(&exe,b"fixture")?;
            fs::write(&prefs,b"{}")?;
            fs::write(prefs.with_extension("bak"),b"{}")?;
            fs::write(base.join("notes.json"),b"[]")?;
            fs::write(base.join("corn.json"),b"12")?;
            let link=crate::shortcut::create(&desk,&exe)?;
            let unrelated=desk.join("陈泽桌宠轻量版 (2).lnk");
            fs::write(&unrelated,b"unrelated")?;
            register_at(&key,&exe)?;
            let startup=user.create_subkey(&run)?.0;
            let command=if remove {r#""D:\other.exe""#.to_owned()}else{format!("\"{}\"",exe.display())};
            startup.set_value("ChenZePetLite",&command)?;
            let out=cleanup(&exe,&key,&run,remove)?.env("CZ_TEST_ROOT",&base).output()?;
            assert!(out.status.success(),"{:?}",out);
            assert!(!exe.exists() && !link.exists() && unrelated.exists() && other.exists());
            assert_eq!(prefs.exists(),!remove);
            assert_eq!(prefs.with_extension("bak").exists(),!remove);
            assert_eq!(base.join("notes.json").exists(),!remove);
            assert_eq!(base.join("corn.json").exists(),!remove);
            assert!(user.open_subkey(&key).is_err());
            assert_eq!(startup.get_raw_value("ChenZePetLite").is_ok(),remove);
        }
        user.delete_subkey(&run)?;
        user.delete_subkey(format!(r"Software\{}",id))?;
        fs::remove_dir_all(base)?;
        Ok(())
    }
}
