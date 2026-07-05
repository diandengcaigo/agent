# PAAC Backup and Restore Runbook

更新时间：2026-06-28

## 目的

执行实例备份、恢复预览和恢复确认，保证交付和运维遇到问题时有可重复路径。

## 备份

```powershell
$body = @{
  includeData = $true
  includeUploads = $true
} | ConvertTo-Json
Invoke-WebRequest -UseBasicParsing `
  -Method Post `
  -Uri http://localhost:3000/api/paac/backup `
  -ContentType 'application/json' `
  -Body $body `
  -OutFile paac-backup.agenthub-instance.gz
```

## 恢复预览

```powershell
curl.exe -sS -X POST `
  -F "file=@paac-backup.agenthub-instance.gz" `
  http://localhost:3000/api/paac/restore/preview
```

## 恢复确认

```powershell
$body = @{
  token = 'preview-token-from-previous-step'
  resolutions = @()
} | ConvertTo-Json -Depth 5
Invoke-WebRequest -UseBasicParsing `
  -Method Post `
  -Uri http://localhost:3000/api/paac/restore/confirm `
  -ContentType 'application/json' `
  -Body $body
```

## 证据

- [`src/app/api/paac/backup/route.ts`](../../src/app/api/paac/backup/route.ts)
- [`src/app/api/paac/restore/preview/route.ts`](../../src/app/api/paac/restore/preview/route.ts)
- [`src/app/api/paac/restore/confirm/route.ts`](../../src/app/api/paac/restore/confirm/route.ts)
