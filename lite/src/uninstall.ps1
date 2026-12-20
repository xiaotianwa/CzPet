$ErrorActionPreference = 'Stop'
$testing = [bool]$env:CZ_TEST_ROOT
try {
    if ($testing) {
        $desktop = Join-Path $env:CZ_TEST_ROOT 'Desktop'
        $prefs = Join-Path $env:CZ_TEST_ROOT 'settings.json'
    } else {
        Add-Type -AssemblyName System.Windows.Forms
        $parent = Get-Process -Id ([int]$env:CZ_PARENT) -ErrorAction SilentlyContinue
        if ($parent -and !$parent.WaitForExit(10000)) { throw '请退出桌宠后重试。' }
        $desktop = [Environment]::GetFolderPath('DesktopDirectory')
        $prefs = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'com.chenze.desktop-pet.lite\settings.json'
    }
    $exe = [IO.Path]::GetFullPath($env:CZ_EXE)
    $dir = [IO.Path]::GetDirectoryName($exe)
    $user = [Microsoft.Win32.Registry]::CurrentUser
    $entry = $user.OpenSubKey($env:CZ_REG)
    if (!$entry -or $entry.GetValue('InstallLocation') -ne $dir -or
        [IO.Path]::GetFileName($exe) -ne 'ChenZePetLite.exe' -or
        [IO.Path]::GetFileName($dir) -ne 'ChenZePetLite') { throw '安装路径发生变化，已停止卸载。' }
    $entry.Close()
    if ((Get-Item -LiteralPath $exe -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw '程序路径无效，已停止卸载。'
    }
    if ($desktop -and [IO.Directory]::Exists($desktop)) {
        $shell = New-Object -ComObject WScript.Shell
        foreach ($item in (Get-ChildItem -LiteralPath $desktop -Filter '陈泽桌宠轻量版*.lnk' -File)) {
            if ($item.Name -notmatch '^陈泽桌宠轻量版( \(\d+\))?\.lnk$' -or
                ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
            try { $target = $shell.CreateShortcut($item.FullName).TargetPath } catch { continue }
            if ($target -eq $exe) { Remove-Item -LiteralPath $item.FullName }
        }
    }
    $run = $user.OpenSubKey($env:CZ_RUN,$true)
    if ($run) {
        if ($run.GetValue('ChenZePetLite') -eq ('"' + $exe + '"')) {
            $run.DeleteValue('ChenZePetLite',$false)
        }
        $run.Close()
    }
    if ($env:CZ_PREFS -eq 'remove') {
        foreach ($item in @($prefs, [IO.Path]::ChangeExtension($prefs,'bak'), (Join-Path (Split-Path $prefs) 'notes.json'), (Join-Path (Split-Path $prefs) 'desk.json'), (Join-Path (Split-Path $prefs) 'corn.json'))) {
            if ([IO.File]::Exists($item)) { Remove-Item -LiteralPath $item }
        }
    }
    Remove-Item -LiteralPath $exe
    $user.DeleteSubKey($env:CZ_REG,$false)
    # Only an empty application folder may be removed.
    if (![IO.Directory]::GetFileSystemEntries($dir).Length) {
        try { [IO.Directory]::Delete($dir,$false) } catch {}
    }
    if (!$testing) { [void][Windows.Forms.MessageBox]::Show('已卸载陈泽桌宠轻量版。','卸载完成') }
} catch {
    if ($testing) { throw }
    [void][Windows.Forms.MessageBox]::Show($_.Exception.Message,'卸载未完成')
    exit 1
}
exit 0
