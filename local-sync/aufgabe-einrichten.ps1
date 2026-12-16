# Richtet die tägliche Windows-Aufgabe "TTDashboard Sync" ein (oder entfernt sie).
#   npm run aufgabe-einrichten                       -> täglich um 07:00
#   npm run aufgabe-einrichten -- -Uhrzeit 18:30     -> andere Uhrzeit
#   npm run aufgabe-einrichten -- -Jetzt             -> zusätzlich sofort einmal starten (Test)
#   npm run aufgabe-einrichten -- -Status            -> letzten Lauf und nächsten Termin anzeigen
#   npm run aufgabe-einrichten -- -Entfernen         -> Aufgabe löschen
# Die Aufgabe läuft unter deinem Benutzer und nur, wenn du angemeldet bist. Dadurch kommt sie an die
# Zugangsdaten in der Windows-Anmeldeinformationsverwaltung, und Windows muss kein Passwort speichern.
# War der PC zur Uhrzeit aus, läuft sie nach, sobald er wieder an ist und du angemeldet bist.
param(
  [string]$Uhrzeit = '07:00',
  [switch]$Jetzt,
  [switch]$Status,
  [switch]$Entfernen
)
$ErrorActionPreference = 'Stop'
$Name = 'TTDashboard Sync'

if ($Status) {
  if (-not (Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue)) { Write-Host "Aufgabe '$Name' ist nicht eingerichtet."; return }
  $info = Get-ScheduledTaskInfo -TaskName $Name
  Write-Host "Letzter Lauf:  $($info.LastRunTime)  (Ergebnis $($info.LastTaskResult), 0 = ok)"
  Write-Host "Nächster Lauf: $($info.NextRunTime)"
  $neu = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'out') -Filter 'sync-*.log' -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | Select-Object -First 1
  if ($neu) { Write-Host "Neuestes Protokoll: $($neu.FullName)"; Write-Host ''; Get-Content -LiteralPath $neu.FullName -Encoding UTF8 -Tail 25 }
  return
}

if ($Entfernen) {
  if (Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $Name -Confirm:$false
    Write-Host "Aufgabe '$Name' entfernt."
  } else { Write-Host "Aufgabe '$Name' gibt es nicht." }
  return
}

try { $zeit = [datetime]::ParseExact($Uhrzeit, 'HH:mm', $null) }
catch { throw "Uhrzeit bitte als HH:mm angeben, z. B. 07:00 (war: $Uhrzeit)." }

$skript = Join-Path $PSScriptRoot 'sync-taeglich.ps1'
if (-not (Test-Path -LiteralPath $skript)) { throw "sync-taeglich.ps1 fehlt in $PSScriptRoot." }
if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'node.exe nicht gefunden. Bitte Node.js installieren.' }

$aktion = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$skript`"" `
  -WorkingDirectory $PSScriptRoot
$ausloeser = New-ScheduledTaskTrigger -Daily -At $zeit
$einstellungen = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 30) `
  -MultipleInstances IgnoreNew `
  -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 15)
$benutzer = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$konto = New-ScheduledTaskPrincipal -UserId $benutzer -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $Name -Action $aktion -Trigger $ausloeser -Settings $einstellungen `
  -Principal $konto -Force `
  -Description 'TTDashboard: Spielcodes, PINs, Q-TTR, Spielplan, Tabellen (click-TT) und TTR (myTischtennis) holen und hochladen. Protokolle in local-sync\out.' | Out-Null

Write-Host "Aufgabe '$Name' eingerichtet: täglich um $($zeit.ToString('HH:mm')) als $benutzer."
Write-Host "Protokolle: $(Join-Path $PSScriptRoot 'out')\sync-*.log"

if ($Jetzt) {
  Start-ScheduledTask -TaskName $Name
  Write-Host 'Läuft jetzt einmal im Hintergrund (dauert meist 1 bis 3 Minuten). Danach das neueste Protokoll ansehen.'
}
