# Corre el radar una vez (paso 135). Usa la misma sesión del centro de datos que universidad-pc (conectar.ps1).
# Lo que muestra queda en radar.log, al lado de ultima-vez.log.
. (Join-Path $PSScriptRoot "..\universidad-pc\sesion.ps1")
$carpeta = Join-Path $env:LOCALAPPDATA "centro-de-datos"
try {
  try { $env:CENTRO_TOKEN = Nuevo-Token }
  catch { Write-Warning "No pude abrir tu sesión del centro de datos ($_). Corre universidad-pc\conectar.ps1 otra vez." }
  node (Join-Path $PSScriptRoot "buscar.mjs") 2>&1 | Tee-Object -FilePath (Join-Path $carpeta "radar.log")
}
finally { Remove-Item Env:CENTRO_TOKEN -ErrorAction SilentlyContinue }
