# WEMB Studio V2 - auto start for Claude Code sessions (SessionStart hook in ~/.claude/settings.json).
# If port 5520 already answers, do nothing. Otherwise start serve.ps1 in a hidden, detached window
# (Node wemb-atomic server when available, else the built-in PowerShell server) and return at once,
# so the Claude session is never held up. No browser is opened: the studio is at http://localhost:5520/
param([int]$Port = 5520)

$ErrorActionPreference = 'SilentlyContinue'
$serve = Join-Path $PSScriptRoot 'serve.ps1'

function Test-Port {
  $c = New-Object System.Net.Sockets.TcpClient
  try { return ($c.ConnectAsync('127.0.0.1', $Port).Wait(400) -and $c.Connected) } catch { return $false } finally { $c.Close() }
}

if (Test-Port) { Write-Output "WEMB Studio V2 already running: http://localhost:$Port/"; exit 0 }
if (-not (Test-Path -LiteralPath $serve)) { Write-Output "WEMB Studio V2: serve.ps1 not found at $serve"; exit 0 }

Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -WorkingDirectory $PSScriptRoot `
  -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $serve + '"'), '-NoBrowser', '-Port', "$Port")
Write-Output "WEMB Studio V2 starting: http://localhost:$Port/"
exit 0
