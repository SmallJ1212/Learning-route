param(
  [string]$OutputApk = ""
)

$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$testRoot = (Resolve-Path $PSScriptRoot).Path
$stageRoot = "D:\devtools\studyflow-android-build"
$jdk = "D:\devtools\jdk\jdk-17.0.20.1+1"
$sdk = "D:\devtools\android-sdk"
$buildTools = Join-Path $sdk "build-tools\35.0.1"
$androidJar = Join-Path $sdk "platforms\android-35\android.jar"
$python = Join-Path $env:USERPROFILE ".dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
$packScript = Join-Path $testRoot "pack-apk.py"

$javac = Join-Path $jdk "bin\javac.exe"
$keytool = Join-Path $jdk "bin\keytool.exe"
$aapt2 = Join-Path $buildTools "aapt2.exe"
$zipalign = Join-Path $buildTools "zipalign.exe"
$apksigner = Join-Path $buildTools "apksigner.bat"
$d8 = Join-Path $buildTools "d8.bat"

foreach ($tool in @($javac, $keytool, $aapt2, $zipalign, $apksigner, $d8, $androidJar, $python, $packScript)) {
  if (-not (Test-Path -LiteralPath $tool)) {
    throw "Missing required tool: $tool"
  }
}

$env:JAVA_HOME = $jdk
$env:PATH = (Join-Path $jdk "bin") + ";" + $env:PATH

if (Test-Path -LiteralPath $stageRoot) {
  Remove-Item -LiteralPath $stageRoot -Recurse -Force
}

$buildDir = Join-Path $stageRoot "build"
$wwwDir = Join-Path $stageRoot "assets\www"
$classesDir = Join-Path $buildDir "classes"
$dexDir = Join-Path $buildDir "dex"
$srcDir = Join-Path $stageRoot "src"
$resDir = Join-Path $testRoot "res"
$stageResDir = Join-Path $stageRoot "res"
$compiledRes = Join-Path $buildDir "compiled-res.zip"
$manifest = Join-Path $stageRoot "AndroidManifest.xml"
$unsignedApk = Join-Path $buildDir "studyflow-test-unsigned.apk"
$alignedApk = Join-Path $buildDir "studyflow-test-aligned.apk"
$signedApk = Join-Path $buildDir "studyflow-test.apk"
$finalDir = Join-Path $testRoot "build"
$keystore = Join-Path $finalDir "debug.keystore"

foreach ($dir in @($stageRoot, $buildDir, $wwwDir, $classesDir, $dexDir, $finalDir)) {
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
}

Copy-Item -LiteralPath (Join-Path $testRoot "AndroidManifest.xml") -Destination $manifest
Copy-Item -LiteralPath (Join-Path $testRoot "src") -Destination $srcDir -Recurse
Copy-Item -LiteralPath $resDir -Destination $stageResDir -Recurse
Copy-Item -LiteralPath (Join-Path $projectRoot "index.html") -Destination $wwwDir
Copy-Item -LiteralPath (Join-Path $projectRoot "favicon.ico") -Destination $wwwDir
Copy-Item -LiteralPath (Join-Path $projectRoot "src") -Destination (Join-Path $wwwDir "src") -Recurse

$javaFiles = Get-ChildItem -LiteralPath $srcDir -Recurse -Filter "*.java" -File |
  Select-Object -ExpandProperty FullName

Write-Output "Compiling Java..."
& $javac -encoding UTF-8 -source 8 -target 8 -classpath $androidJar -d $classesDir $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Output "Compiling Android resources..."
& $aapt2 compile --dir $stageResDir -o $compiledRes
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Output "Linking APK resources and assets..."
& $aapt2 link `
  -o $unsignedApk `
  -I $androidJar `
  --manifest $manifest `
  -R $compiledRes `
  --auto-add-overlay `
  --min-sdk-version 23 `
  --target-sdk-version 34 `
  --version-code 8 `
  --version-name 0.4.3
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Output "Dexing Java classes..."
$classFiles = Get-ChildItem -LiteralPath $classesDir -Recurse -Filter "*.class" -File |
  Select-Object -ExpandProperty FullName
& $d8 --lib $androidJar --min-api 23 --output $dexDir $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Output "Packing assets and classes.dex..."
& $python $packScript $unsignedApk $wwwDir $dexDir
if ($LASTEXITCODE -ne 0) { throw "asset packing failed" }

Write-Output "Aligning APK..."
& $zipalign -f 4 $unsignedApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

if (-not (Test-Path -LiteralPath $keystore)) {
  Write-Output "Generating debug keystore..."
  & $keytool -genkeypair `
    -keystore $keystore `
    -storepass android `
    -keypass android `
    -alias androiddebugkey `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -dname "CN=Android Debug,O=Android,C=US"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

Write-Output "Signing APK..."
& $apksigner sign `
  --ks $keystore `
  --ks-pass pass:android `
  --key-pass pass:android `
  --out $signedApk `
  $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

& $apksigner verify --verbose $signedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$finalApk = if ($OutputApk) { $OutputApk } else { Join-Path $finalDir "studyflow-test.apk" }
Copy-Item -LiteralPath $signedApk -Destination $finalApk -Force
Write-Output "APK=$finalApk"
