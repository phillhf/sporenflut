# Testet und baut Island Generals: APK zum direkten Installieren, AAB für den Play Store
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; Set-Location $root
$keys = Join-Path $root '..\sporenflut-keys'
$env:TEMP = $env:TMP = 'C:\Android\tmp'
function Check($was) { if ($LASTEXITCODE -ne 0) { throw "Fehlgeschlagen: $was" } }

node --test tests/regeln.test.js tests/ziele.test.js tests/neues.test.js tests/runde.test.js | Select-String '^(✖|ℹ (pass|fail))'; Check 'Tests'
$klassen = 'C:\Android\tmp\sporenflut-klassen'
javac -encoding UTF-8 -d $klassen app\src\main\java\io\github\phillhf\sporenflut\Leitung.java tests\LeitungTest.java; Check 'Verbindungstest übersetzen'
java -cp $klassen io.github.phillhf.sporenflut.LeitungTest; Check 'Verbindungstest'
& .\gradlew.bat assembleRelease bundleRelease lintRelease --parallel --console=plain -q; Check 'Bau'
$ver = [regex]::Match((Get-Content app\build.gradle.kts -Raw), 'versionName = "([^"]+)"').Groups[1].Value
New-Item -ItemType Directory -Force ausgabe | Out-Null
$apk = "ausgabe\Island-Generals-$ver.apk"
# Bis 0.1.1 war die App mit dem Testschlüssel signiert. Der Herkunftsnachweis erlaubt ab Android 9 das Update ohne Neuinstallation.
$signer = Join-Path $env:LOCALAPPDATA 'Android\Sdk\build-tools\36.0.0\apksigner.bat'
& $signer sign --out $apk --lineage "$keys\herkunft.bin" --rotation-min-sdk-version 28 `
    --ks "$keys\alt-debug.keystore" --ks-pass pass:android `
    --next-signer --ks "$keys\sporenflut.jks" --ks-key-alias sporenflut --ks-pass "file:$keys\passwort.txt" `
    app\build\outputs\apk\release\app-release.apk; Check 'Signieren'
Remove-Item "$apk.idsig" -ErrorAction SilentlyContinue
Copy-Item app\build\outputs\bundle\release\app-release.aab "ausgabe\Island-Generals-$ver-NUR-PLAY-STORE.aab" -Force
"$((Get-FileHash $apk).Hash.ToLower()) *Island-Generals-$ver.apk" | Set-Content "$apk.sha256"
& $signer verify $apk; Check 'Signatur prüfen'
Write-Output "Fertig: $apk (Handy) und ausgabe\Island-Generals-$ver-NUR-PLAY-STORE.aab (Play Store)"
