$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
npm.cmd run build
if ($LASTEXITCODE) { throw 'Web build failed' }
dotnet publish windows/Omni.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o work/portable
if ($LASTEXITCODE) { throw 'Windows build failed' }
Copy-Item dist/index.html work/portable/omni.html
Copy-Item LICENSE,NOTICE,README.md,README.ko.md work/portable/
$cache = (dotnet nuget locals global-packages --list).Split(' ',2)[1].Trim()
foreach ($kind in 'netcore','windowsdesktop') {
  $dir=Get-ChildItem (Join-Path $cache "microsoft.$kind.app.runtime.win-x64") -Directory | Where-Object {$_.Name -like '10.0.*'} | Sort-Object {[version]$_.Name} -Descending | Select-Object -First 1
  Get-ChildItem $dir.FullName -File | Where-Object {$_.Name -match 'LICENSE|NOTICES'} | ForEach-Object {Copy-Item $_.FullName "work/portable/$kind-$($_.Name)"}
}
$files=Get-ChildItem work/portable -File | Where-Object {$_.Name -match '^(OMNI-Lens.exe|omni.html|LICENSE|NOTICE|README.*md|netcore-.*|windowsdesktop-.*)$'}
Compress-Archive -Path $files.FullName -DestinationPath work/OMNI-Windows-x64.zip -Force
Copy-Item dist/index.html work/omni.html
Copy-Item dist/OMNI-Selection.zip work/OMNI-Selection.zip
Get-FileHash work/OMNI-Windows-x64.zip,work/omni.html,work/OMNI-Selection.zip | ForEach-Object {"$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)"} | Set-Content work/SHA256SUMS.txt -Encoding ascii
