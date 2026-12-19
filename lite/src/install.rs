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
            fs::create_dir_all(plan.folder.parent().unwrap())?;
            fs::create_dir(&plan.folder).map_err(|_| "目录已存在或无法写入，请选择其他位置")?;
            w.eval("progress(15)")?;
            let mut file = fs::File::create_new(&target)?;
            std::io::copy(&mut fs::File::open(exe)?, &mut file)?;
            file.sync_all()?;
            drop(file);
            w.eval("progress(85)")?;
            plan.installed = true;
            let mut warning = "";
            if data == true
                && !cfg!(feature = "verify")
                && shell(
                    r#"$ErrorActionPreference='Stop'
 $link=Join-Path ([Environment]::GetFolderPath('Desktop')) '陈泽桌宠轻量版.lnk'
 if(Test-Path -LiteralPath $link){exit 1}
 $s=(New-Object -ComObject WScript.Shell).CreateShortcut($link)
 $s.TargetPath=$env:CZ_TARGET
 $s.Save()"#,
                    &target,
                )
                .is_err()
            {
                warning = "已安装，桌面快捷方式已存在或无法创建"
            }
            w.eval("progress(100)")?;
            return Ok(json!({"warning":warning}));
        }
        "start" if plan.installed => {
            Command::new(target).spawn()?;
            w.close()?
        }
        _ => return Err("操作不可用".into()),
    }
    Ok(V::Null)
}
