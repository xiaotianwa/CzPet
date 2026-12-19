use super::*;
use std::os::windows::process::CommandExt;
use std::process::Command;
#[derive(Default)]
pub struct Plan {
    folder: PathBuf,
    previous: Option<String>,
    installed: bool,
}
impl Plan {
    fn describe(&mut self, exe: &PathBuf) -> Result<V> {
        self.previous = upgrade::version(&self.folder.join(upgrade::EXE));
        let version = env!("CARGO_PKG_VERSION");
        let reserve = if self.previous.is_some() { fs::metadata(self.folder.join(upgrade::EXE))?.len() } else { 0 };
        Ok(json!({"path":self.folder,"version":version,"mb":(fs::metadata(exe)?.len()+reserve).div_ceil(1048576),
            "previous":self.previous,"newer":self.previous.as_deref().and_then(upgrade::numbers) > upgrade::numbers(version)}))
    }
}

enum Change { Same, New, Upgrade(PathBuf) }
impl Change {
    fn finish<T>(self, target: &PathBuf, result: Result<T>) -> Result<T> {
        if result.is_ok() {
            if let Self::Upgrade(old) = self { let _ = fs::remove_file(old); }
            return result;
        }
        let restore = match &self {
            Self::Same => return result,
            Self::New => fs::remove_file(target),
            Self::Upgrade(old) => fs::rename(old, target),
        };
        if let Err(e) = restore {
            let hint = match self {
                Self::Upgrade(old) => format!("旧版备份位于 {}",old.display()),
                _ => format!("请检查 {}",target.display())
            };
            return Err(format!("自动回滚失败。{hint}。{e}").into());
        }
        result.map_err(|e| format!("程序已回滚。{e}").into())
    }
}
fn replace(w: &Win, plan: &Plan, exe: &PathBuf, target: &PathBuf) -> Result<Change> {
    let existing = target.try_exists()?;
    if existing {
        let old = upgrade::version(target).ok_or("同名文件无法识别为陈泽桌宠，请更换安装目录。")?;
        if upgrade::numbers(&old).ok_or("无法识别原版本号")? > upgrade::numbers(env!("CARGO_PKG_VERSION")).unwrap() {
            return Err("已安装的版本更新，已取消覆盖。".into());
        }
        if fs::read(target)? == fs::read(exe)? { return Ok(Change::Same); }
        if plan.previous.as_ref() != Some(&old) {
            return Err("安装目录中的版本已变化，请重新打开安装向导。".into());
        }
    }
    let tmp = plan.folder.join(format!(".install-{}.tmp", std::process::id()));
    let mut file = fs::File::create_new(&tmp)?;
    let backup = plan.folder.join(format!(".previous-{}.bak", std::process::id()));
    let mut backed_up = false;
    let result = (|| -> Result<Change> {
        let len = std::io::copy(&mut fs::File::open(exe)?, &mut file)?;
        file.sync_all()?;
        drop(file);
        if len != fs::metadata(exe)?.len() || upgrade::version(&tmp).as_deref() != Some(env!("CARGO_PKG_VERSION")) {
            return Err("新版文件校验失败，请重新下载安装包。".into());
        }
        if existing {
            let mut old = fs::File::create_new(&backup)?;
            backed_up = true;
            std::io::copy(&mut fs::File::open(target)?, &mut old)?;
            old.sync_all()?;
            drop(old);
            w.eval("progress(50)")?;
            upgrade::close_previous(target)?;
        }
        w.eval("progress(70)")?;
        for attempt in 0..=12 {
            if fs::rename(&tmp, target).is_ok() {
                return Ok(if existing { Change::Upgrade(backup.clone()) } else { Change::New });
            }
            if attempt < 12 { std::thread::sleep(Duration::from_millis(100)); }
        }
        Err("无法写入程序，请检查文件占用和目录权限后重试。".into())
    })();
    if result.is_err() { let _ = fs::remove_file(tmp); }
    if result.is_err() && backed_up { let _ = fs::remove_file(backup); }
    result
}
fn shell(code: &str, path: &PathBuf) -> Result<String> {
    let output = Command::new(
        PathBuf::from(env::var_os("SystemRoot").unwrap())
            .join("System32/WindowsPowerShell/v1.0/powershell.exe"),
    )
    .creation_flags(0x08000000)
    .args(["-NoProfile", "-NonInteractive", "-STA", "-Command", code])
    .env("CZ_TARGET", path)
    .output()?;
    if !output.status.success() {
        return Err("Windows 操作失败".into());
    }
    Ok(String::from_utf8(output.stdout)?.trim().to_string())
}
pub fn handle(w: &Win, plan: &mut Plan, op: &str, data: V) -> Result<V> {
    let exe = env::current_exe()?;
    let target = plan.folder.join(upgrade::EXE);
    match op {
        "close" => w.close()?,
        "info" if !plan.installed => {
            plan.folder = if cfg!(feature = "verify") {
                w.state::<State>().file.parent().unwrap().join("ChenZePetLite")
            } else {
                upgrade::discover(w.path().local_data_dir()?.join("Programs/ChenZePetLite"),
                    w.path().desktop_dir().ok().as_deref())
            };
            return plan.describe(&exe);
        }
        "choose" if !plan.installed => {
            let selected = shell(
                r#"Add-Type -AssemblyName System.Windows.Forms
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $dialog=New-Object System.Windows.Forms.FolderBrowserDialog
 if($dialog.ShowDialog() -eq 'OK'){[Console]::WriteLine($dialog.SelectedPath)}"#,
                &target,
            )?;
            if !selected.is_empty() {
                plan.folder = upgrade::destination(PathBuf::from(selected));
            }
            return plan.describe(&exe);
        }
        "install" if !plan.installed && !plan.folder.as_os_str().is_empty() => {
            let _guard = instance::acquire_installer()?.ok_or("另一个安装向导正在工作，请稍后重试。")?;
            fs::create_dir_all(&plan.folder).map_err(|_| "无法创建安装目录，请检查写入权限")?;
            w.eval("progress(15)")?;
            let change = replace(w, plan, &exe, &target)?;
            let finish = || -> Result<Option<String>> {
              w.eval("progress(85)")?;
              let shortcut = if data == true || data["shortcut"] == true {
                let desktop = if cfg!(feature = "verify") {
                    plan.folder.parent().unwrap().join("测试 桌面")
                } else {
                    w.path().desktop_dir()?
                };
                // Create ShellLink on its own STA regardless of the WebView apartment.
                let installed_exe = target.clone();
                let link = std::thread::spawn(move || shortcut::update(&desktop, &installed_exe))
                    .join().map_err(|_| "创建快捷方式失败")?
                    .map_err(|e|format!("无法创建快捷方式，请检查桌面权限。{e}"))?;
                Some(link)
            } else {
                None
            };
              if let Err(e) = crate::uninstall::register(&target) {
                  if let Some(link) = shortcut { link.restore()?; }
                  return Err(format!("注册 Windows 卸载入口失败。{e}").into());
              }
              Ok(shortcut.map(|link|link.path.file_stem().unwrap().to_string_lossy().into_owned()))
            };
            let shortcut = change.finish(&target, finish())?;
            plan.installed = true;
            w.eval("progress(100)")?;
            return Ok(json!({"shortcut":shortcut}));
        }
        "start" if plan.installed => {
            Command::new(target).spawn()?;
            w.close()?
        }
        _ => return Err("操作不可用".into()),
    }
    Ok(V::Null)
}

#[test]
fn rollback_or_commit_binary() -> Result<()> {
    let dir=env::temp_dir().join(format!("cz-replace-{}",std::process::id()));
    fs::create_dir(&dir)?;
    let exe=dir.join(upgrade::EXE);
    let bak=dir.join("previous.bak");
    fs::write(&exe,b"new")?;
    fs::write(&bak,b"old")?;
    let failure=|| -> Result<()> {Err("registration failed".into())};
    assert!(Change::Upgrade(bak.clone()).finish(&exe,failure()).is_err());
    assert_eq!(fs::read(&exe)?,b"old");
    assert!(Change::New.finish(&exe,failure()).is_err());
    assert!(!exe.exists());
    fs::write(&exe,b"new")?;
    fs::write(&bak,b"old")?;
    Change::Upgrade(bak.clone()).finish(&exe,Ok(()))?;
    assert!(!bak.exists());
    assert_eq!(fs::read(&exe)?,b"new");
    fs::remove_file(exe)?;
    fs::remove_dir(dir)?;
    Ok(())
}
