$ErrorActionPreference = 'Stop'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw '找不到 .NET Framework csc.exe' }
$source = Join-Path $PSScriptRoot 'TimeTrackCollector.cs'
$target = Join-Path $PSScriptRoot 'TimeTrackCollector.exe'
& $csc /nologo /target:winexe /optimize+ /out:$target $source
if ($LASTEXITCODE -ne 0) { throw "编译失败：$LASTEXITCODE" }
Write-Host "已生成 $target"
