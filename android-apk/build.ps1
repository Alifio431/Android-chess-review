# Builds ChessReview Local APK with the Android SDK build tools directly.
# No Gradle required.

$ErrorActionPreference = 'Continue'

$Root       = Split-Path -Parent $MyInvocation.MyCommand.Path
$Sdk        = "$env:LOCALAPPDATA\Android\Sdk"
# d8 from build-tools 34 crashes (R8 NPE) on MainActivity$1; 36 dexes it correctly.
$D8Tools    = Join-Path $Sdk 'build-tools\36.1.0'
$BuildTools = Join-Path $Sdk 'build-tools\34.0.0'
$Platform   = Join-Path $Sdk 'platforms\android-34'
$JavaHome   = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { Join-Path $env:USERPROFILE '.jdks\jbr-25' }

$src     = Join-Path $Root 'src'
$res     = Join-Path $src  'res'
$assets  = Join-Path $Root 'app\assets'
$build   = Join-Path $Root 'build'
$gen     = Join-Path $build 'gen'
$classes = Join-Path $build 'classes'
$dex     = Join-Path $build 'dex'
$out     = Join-Path $Root 'dist'

$env:JAVA_HOME = $JavaHome
$env:PATH = "$JavaHome\bin;$env:PATH"

function Say($m) { Write-Host "  $m" -ForegroundColor Cyan }

Write-Host "`n[1/8] Cleaning" -ForegroundColor Green
foreach ($d in $build, $out) {
  if (Test-Path $d) { Remove-Item $d -Recurse -Force }
}
New-Item -ItemType Directory -Force -Path $gen, $classes, $dex, $out | Out-Null

Write-Host "[2/8] Compiling resources (aapt2)" -ForegroundColor Green
$flat = Join-Path $build 'flat'
New-Item -ItemType Directory -Force -Path $flat | Out-Null

$aapt2 = Join-Path $BuildTools 'aapt2.exe'
& $aapt2 compile --dir $res -o "$flat\resources.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

$androidJar = Join-Path $Platform 'android.jar'
$linked = Join-Path $build 'linked.apk'
& $aapt2 link `
  -I $androidJar `
  --manifest (Join-Path $src 'AndroidManifest.xml') `
  --java $gen `
  -A $assets `
  --min-sdk-version 24 `
  --target-sdk-version 34 `
  --version-code 1 `
  --version-name 1.0.0 `
  -o $linked `
  "$flat\resources.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }
Say "linked.apk ready"

Write-Host "[3/8] Compiling Java (javac)" -ForegroundColor Green
$sources = @()
$sources += (Get-ChildItem -Path (Join-Path $src 'java') -Recurse -Filter *.java -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
$sources += (Get-ChildItem -Path $gen -Recurse -Filter *.java -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
if ($sources.Count -eq 0) { throw "no .java sources found under $src\java" }
Write-Host "       $($sources.Count) source file(s)"

$javacLog = Join-Path $build 'javac.log'
$javacArgs = @(
  '--release', '8',
  '-nowarn',
  '-encoding', 'UTF-8',
  '-classpath', $androidJar,
  '-d', $classes
) + $sources

# javac writes notes/warnings to stderr; with $ErrorActionPreference='Stop'
# that would abort. Capture both streams as plain text instead.
$javacOut = & javac @javacArgs 2>&1 | ForEach-Object { "$_" }
$javacCode = $LASTEXITCODE
$javacOut | Set-Content $javacLog
if ($javacCode -ne 0) {
  $javacOut | Where-Object { $_.Trim() } | Select-Object -First 25 |
    ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
  throw "javac failed with exit code $javacCode"
}
if (-not (Test-Path (Join-Path $classes 'com\chessreview\local\MainActivity.class'))) {
  throw "javac produced no MainActivity.class"
}
Say "classes compiled"

Write-Host "[4/8] Dexing (d8)" -ForegroundColor Green
$classFiles = Get-ChildItem -Path $classes -Recurse -Filter *.class | ForEach-Object { $_.FullName }
$d8 = Join-Path $D8Tools 'd8.bat'

# d8.bat must run from a space-free directory; copy classes into TEMP first.
$d8Work = Join-Path $env:TEMP 'cr-d8'
if (Test-Path $d8Work) { Remove-Item $d8Work -Recurse -Force }
New-Item -ItemType Directory -Force -Path $d8Work | Out-Null
Copy-Item -Path (Join-Path $classes '*') -Destination $d8Work -Recurse -Force

Push-Location $d8Work
try {
  $d8Out = Join-Path $d8Work 'out'
  New-Item -ItemType Directory -Force -Path $d8Out | Out-Null
  $d8Inputs = Get-ChildItem -Path $d8Work -Recurse -Filter *.class |
                Where-Object { $_.FullName -notlike '*\out\*' } |
                ForEach-Object { $_.FullName }
  & $d8 --release --min-api 24 --lib $androidJar --output $d8Out @d8Inputs 2>&1 |
    ForEach-Object { if ("$_".Trim()) { Say $_ } }
  $d8Code = $LASTEXITCODE
  if ($d8Code -ne 0) { throw "d8 failed with exit code $d8Code" }
  $produced = Join-Path $d8Out 'classes.dex'
  if (-not (Test-Path $produced)) { throw "d8 produced no classes.dex" }
  Copy-Item $produced (Join-Path $dex 'classes.dex') -Force
} finally {
  Pop-Location
}
Say "classes.dex ready"

Write-Host "[5/8] Adding dex to APK" -ForegroundColor Green
Push-Location $dex
& jar uf $linked classes.dex
Pop-Location
Say "dex packaged"

Write-Host "[6/8] Zipaligning" -ForegroundColor Green
$zipalign = Join-Path $BuildTools 'zipalign.exe'
$aligned = Join-Path $build 'aligned.apk'
& $zipalign -f -p 4 $linked $aligned
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "[7/8] Signing (debug keystore)" -ForegroundColor Green
$keyStore = Join-Path $Root 'keystore\debug.keystore'
if (-not (Test-Path $keyStore)) {
  New-Item -ItemType Directory -Force -Path (Split-Path $keyStore) | Out-Null
  & keytool -genkeypair -v `
    -keystore $keyStore `
    -storepass android -keypass android `
    -alias androiddebugkey `
    -keyalg RSA -keysize 2048 -validity 10950 `
    -dname "CN=Android Debug,O=Android,C=US" 2>&1 | Out-Null
  Say "created debug keystore"
}

$final = Join-Path $out 'ChessReview-Local.apk'
$apksigner = Join-Path $BuildTools 'apksigner.bat'
& $apksigner sign `
  --ks $keyStore `
  --ks-pass pass:android `
  --key-pass pass:android `
  --ks-key-alias androiddebugkey `
  --min-sdk-version 24 `
  --out $final `
  $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

Write-Host "[8/8] Verifying" -ForegroundColor Green
& $apksigner verify --print-certs $final 2>&1 | Select-Object -First 4 | ForEach-Object { Say $_ }

$size = [math]::Round((Get-Item $final).Length / 1MB, 2)
Write-Host "`nBuild OK -> $final ($size MB)" -ForegroundColor Green
