$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    cargo test --release --locked
    if ($LASTEXITCODE) { throw "Rust tests failed" }
    cargo build --release --locked
    if ($LASTEXITCODE) { throw "Build failed" }
    New-Item -ItemType Directory -Force -Path dist | Out-Null
    Copy-Item -LiteralPath target/release/chenze-lite.exe -Destination dist/ChenZePetLite.exe
    Copy-Item -LiteralPath target/release/chenze-lite.exe -Destination dist/ChenZePetLite-Setup.exe
    Compress-Archive -LiteralPath dist/ChenZePetLite-Setup.exe -DestinationPath dist/ChenZePetLite-x64.zip -CompressionLevel Optimal -Force
    Get-FileHash -Path dist/*
} finally {
    Pop-Location
}
