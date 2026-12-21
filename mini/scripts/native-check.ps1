param([string]$CompilerRoot = 'C:\Program Files (x86)\Tencent\微信web开发者工具\resources\app.asar.unpacked\node_modules')
$ErrorActionPreference = 'Stop'
# Override CompilerRoot with the installed resources/app.asar.unpacked/node_modules directory.
$nativeWcc = Join-Path $CompilerRoot 'wcc-exec/wcc.exe'
$nativeWcsc = Join-Path $CompilerRoot 'wcc-exec/wcsc.exe'
if (!(Test-Path -LiteralPath $nativeWcc) -or !(Test-Path -LiteralPath $nativeWcsc)) { throw '请指定包含 wcc-exec 的 CompilerRoot' }
$nativeOutput = Join-Path ([IO.Path]::GetTempPath()) ('englishlearn-native-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $nativeOutput | Out-Null
Push-Location (Join-Path $PSScriptRoot '../dist')
try {
    $nativeTemplates = @(rg --files -g '*.wxml')
    $nativeStyles = @(rg --files -g '*.wxss')
    & $nativeWcc -o (Join-Path $nativeOutput 'wxml.js') @nativeTemplates
    if ($LASTEXITCODE -ne 0) { throw 'WXML 原生编译失败' }
    & $nativeWcsc -o (Join-Path $nativeOutput 'wxss.js') @nativeStyles
    if ($LASTEXITCODE -ne 0) { throw 'WXSS 原生编译失败' }
    Write-Output "原生语法编译通过：$($nativeTemplates.Count) 模板、$($nativeStyles.Count) 样式；产物 $nativeOutput。不代表运行时 UI 验收。"
} finally { Pop-Location }
