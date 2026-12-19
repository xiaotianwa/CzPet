use super::*;
use std::os::windows::process::CommandExt;
use std::process::Command;
#[derive(Default)]
pub struct Plan {
    folder: PathBuf,
    installed: bool,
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
    let target = plan.folder.join("ChenZePetLite.exe");
    match op {
        "close" => w.close()?,
        "info" if !plan.installed => {
            let base = if cfg!(feature = "verify") {
                w.state::<State>().file.parent().unwrap().to_owned()
            } else {
                w.path().local_data_dir()?.join("Programs")
            };
            plan.folder = base.join("ChenZePetLite");
            return Ok(
                json!({"path":plan.folder,"version":env!("CARGO_PKG_VERSION"),"mb":fs::metadata(exe)?.len().div_ceil(1048576)}),
            );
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
                plan.folder = PathBuf::from(selected).join("ChenZePetLite")
            }
            return Ok(json!(plan.folder));
        }
        "install" if !plan.installed && !plan.folder.as_os_str().is_empty() => {
            fs::create_dir_all(&plan.folder).map_err(|_| "无法创建安装目录，请检查写入权限")?;
            w.eval("progress(15)")?;
            let existing = target.try_exists()?;
            if existing && (target.symlink_metadata()?.file_type().is_symlink() || !target.is_file()) {
                return Err("安装目标不是普通文件，请更换目录".into());
            }
            if !existing || fs::read(&target)? != fs::read(&exe)? {
                if existing && data["replace"] != true {
                    return Ok(json!({"confirmReplace":true}));
                }
                let tmp = plan.folder.join(format!(".install-{}.tmp", std::process::id()));
                let mut file = fs::File::create_new(&tmp)?;
                let copied = std::io::copy(&mut fs::File::open(exe)?, &mut file)
                    .and_then(|_| file.sync_all());
                drop(file);
                if copied.and_then(|_| fs::rename(&tmp, &target)).is_err() {
                    let _ = fs::remove_file(tmp);
                    return Err("无法写入程序，请先退出正在运行的桌宠并检查目录权限".into());
                }
            }
            w.eval("progress(85)")?;
            let shortcut = if data == true || data["shortcut"] == true {
                let desktop = if cfg!(feature = "verify") {
                    plan.folder.parent().unwrap().join("测试 桌面")
                } else {
                    w.path().desktop_dir()?
                };
                // Create ShellLink on its own STA regardless of the WebView apartment.
                let installed_exe = target.clone();
                let link = std::thread::spawn(move || shortcut::create(&desktop, &installed_exe))
                    .join().map_err(|_| "创建快捷方式失败")?
                    .map_err(|e|format!("程序已复制，但无法创建快捷方式。请检查桌面权限后重试，或取消勾选。{e}"))?;
                Some(link.file_stem().unwrap().to_string_lossy().into_owned())
            } else {
                None
            };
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
