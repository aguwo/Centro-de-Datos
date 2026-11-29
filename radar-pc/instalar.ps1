# Hace que el radar corra solo (paso 135). Se corre una sola vez (no necesita permisos de administrador).
# Crea la tarea «Centro de datos - Radar» en el Programador de tareas de Windows: todos los días a las 21:00 y, si el PC
# estaba apagado a esa hora, apenas vuelve. Cada radar decide si le toca según su «Cada cuánto» (diaria, semanal, mensual).
# Necesita Claude Code instalado y con tu cuenta (claude en la terminal) y haber corrido universidad-pc\conectar.ps1.
# Para dejar de hacerlo: Unregister-ScheduledTask "Centro de datos - Radar"
$correr = Join-Path $PSScriptRoot "correr.ps1"
$accion = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$correr`""
$cadaDia = New-ScheduledTaskTrigger -Daily -At "21:00"
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName "Centro de datos - Radar" -Action $accion -Trigger $cadaDia -Settings $ajustes -Force | Out-Null
Write-Host "Listo: el radar revisa todos los días a las 21:00. Lo último que hizo queda en $env:LOCALAPPDATA\centro-de-datos\radar.log"
