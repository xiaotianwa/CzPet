use serde_json::Value;
use std::{fs, io::{self, Write}, path::Path};

fn read(file: &Path) -> io::Result<Option<Value>> {
    match fs::read(file) {
        Ok(bytes) => Ok(serde_json::from_slice::<Value>(&bytes).ok().filter(|v|
            matches!(v["character"].as_str(), Some("gold" | "blond")))),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

pub fn load(file: &Path) -> Option<Value> {
    read(file).ok().flatten().or_else(|| read(&file.with_extension("bak")).ok().flatten())
}

pub fn atomic(file: &Path, v: &Value) -> io::Result<()> {
    let temp = file.with_extension(format!("{}.tmp", std::process::id()));
    let mut out = fs::File::create_new(&temp)?;
    let result = (|| {
        out.write_all(v.to_string().as_bytes())?;
        out.sync_all()?;
        drop(out);
        fs::rename(&temp, file)
    })();
    if result.is_err() { let _ = fs::remove_file(temp); }
    result
}

pub fn save(file: &Path, v: &Value) -> io::Result<()> {
    let backup = file.with_extension("bak");
    let old = read(file)?;
    if old.as_ref() == Some(v) {
        if read(&backup)?.is_none() { atomic(&backup, v)?; }
        return Ok(());
    }
    if let Some(valid) = old {
        atomic(&backup, &valid)?;
    } else if read(&backup)?.is_none() {
        atomic(&backup, v)?;
    }
    atomic(file, v)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_primary_recovers_without_poisoning_backup() -> io::Result<()> {
        let dir = std::env::temp_dir().join(format!("cz-config-{}",std::process::id()));
        fs::create_dir(&dir)?;
        let path = dir.join("settings.json");
        let old = serde_json::json!({"character":"blond","size":68});
        let new = serde_json::json!({"character":"gold","size":82});
        save(&path,&old)?;
        save(&path,&new)?;
        save(&path,&new)?;
        assert_eq!(load(&path),Some(new));
        for bad in ["{", "[]", "null", "{}", r#"{"character":"oops"}"#] {
            fs::write(&path,bad)?;
            assert_eq!(load(&path).as_ref(),Some(&old));
            save(&path,&old)?;
        }
        fs::remove_file(&path)?;
        assert_eq!(load(&path), Some(old));
        fs::remove_file(path.with_extension("bak"))?;
        fs::remove_dir(dir)
    }
}
