# Registers the Ventas 32 sync as a scheduled task. Run once from an elevated PowerShell, after creating
# config.json from config.example.json:
#   powershell -ExecutionPolicy Bypass -File <folder>\install.ps1
# Remove it with: Unregister-ScheduledTask -TaskName 'Lionel Ventas 32 sync' -Confirm:$false
$ErrorActionPreference = 'Stop'
$taskName = 'Lionel Ventas 32 sync'
$script = Join-Path $PSScriptRoot 'sync.ps1'
$config = Join-Path $PSScriptRoot 'config.json'
if (-not (Test-Path $config)) { throw "Create $config from config.example.json first" }

# Only SYSTEM and the Administrators (well-known SIDs, so any language works) touch this folder. config.json holds
# the token, and sync.ps1 runs as SYSTEM: a script any user could edit would be code running as SYSTEM.
icacls $PSScriptRoot /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)(F)' '*S-1-5-32-544:(OI)(CI)(F)' /T | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not restrict the permissions of $PSScriptRoot" }

# SYSTEM runs it without a visible window and without anyone logged in.
$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
$every10Minutes = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
    -RepetitionInterval (New-TimeSpan -Minutes 10) -RepetitionDuration (New-TimeSpan -Days 3650)
$atStartup = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $every10Minutes, $atStartup `
    -Settings $settings -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName $taskName
Write-Host "Installed '$taskName'. It runs every 10 minutes; check agent.log in $PSScriptRoot."
