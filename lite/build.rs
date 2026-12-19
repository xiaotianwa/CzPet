fn main() {
    for path in [
        "../renderer",
        "../assets",
        "../installer",
        "../electron",
        "brand",
        "about.js",
        "about.css",
        "tauri.conf.json",
        "prepare.cjs",
        "bridge.js",
        "verify.js",
    ] {
        println!("cargo:rerun-if-changed={path}");
    }
    assert!(std::process::Command::new("node")
        .arg("prepare.cjs")
        .status()
        .unwrap()
        .success());
    tauri_build::build()
}
