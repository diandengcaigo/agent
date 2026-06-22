# Local Dev Server Runbook

## Start

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

Open:

```text
http://localhost:3000/
```

Health check:

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/platform -TimeoutSec 5
```

Expected:

```text
200 {"platform":"windows"}
```

## Start Hidden From PowerShell

Use quoted `set "NAME=value"` syntax. Without the quotes, `cmd.exe` can include the space before `&&` in the environment value and create a bad directory such as `.agenthub-data `.

```powershell
$pnpm='C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin\pnpm.cmd'
$cmd='/d /c "set "PATH=E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;%PATH%" && set "AGENTHUB_DATA_DIR=E:\bitdance-agenthub\.agenthub-data" && cd /d E:\bitdance-agenthub && "' + $pnpm + '" dev >NUL 2>NUL"'
Start-Process -FilePath 'cmd.exe' -ArgumentList $cmd -WorkingDirectory 'E:\bitdance-agenthub' -WindowStyle Hidden
```

## Stop

Find the process:

```powershell
Get-CimInstance Win32_Process |
  Where-Object { $_.CommandLine -like '*bitdance-agenthub*' -or $_.CommandLine -like '*next dev*' } |
  Select-Object ProcessId,Name,CommandLine
```

Stop only the AgentHub dev server processes:

```powershell
Stop-Process -Id <processId> -Force
```

## Clean Runtime Leftovers

Inspect runtime directories:

```powershell
Get-ChildItem -Force |
  Where-Object { $_.Name -like '.agenthub-data*' } |
  ForEach-Object {
    $codes = ($_.Name.ToCharArray() | ForEach-Object { [int][char]$_ }) -join ','
    [PSCustomObject]@{ Name = $_.Name; Length = $_.Name.Length; Codes = $codes }
  }
```

If a bad trailing-space directory exists, stop the dev server first, then remove it with a Win32 extended path:

```powershell
$bad='\\?\E:\bitdance-agenthub\.agenthub-data '
if (Test-Path -LiteralPath $bad) {
  Remove-Item -LiteralPath $bad -Recurse -Force
}
```

## Repair SQLite Binding

After `pnpm build`, restore the Node binding:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm sqlite:ensure:node
node -e "require('better-sqlite3'); console.log('better-sqlite3 ok for node abi ' + process.versions.modules)"
```

Expected:

```text
better-sqlite3 ok for node abi 127
```

## Validation Commands

Run these sequentially. Do not run `pnpm build` in parallel with tests because it switches the native SQLite binding to Electron ABI.

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_E2E_BROWSER_CHANNEL="chrome"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```

## Cleanup Validation Data

Preview cleanup after real smoke runs:

```powershell
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm validation:cleanup
```

Apply after checking the matched conversations and directories:

```powershell
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm validation:cleanup -- --apply
```
