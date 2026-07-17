'use client'

import { useEffect, useRef } from 'react'
import {
  AlertTriangle,
  Check,
  Clipboard,
  KeyRound,
  Loader2,
  Monitor,
  Network,
  QrCode,
  RotateCw,
  Smartphone,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { drawQRCode, encodeQR } from '@/lib/qr-encoder'
import type { ConnectionHint } from '@/lib/api'

function hintIcon(kind: ConnectionHint['kind']) {
  switch (kind) {
    case 'tailscale':
    case 'lan':
      return <Network className="size-4 flex-none text-muted-foreground" />
    case 'local':
      return <Monitor className="size-4 flex-none text-muted-foreground" />
  }
}

interface CompanionTabProps {
  hints: ConnectionHint[]
  loading: boolean
  copiedUrl: string | null
  companionMode: 'off' | 'lan' | 'tailnet'
  mobileDeviceToken: string
  busy: boolean
  tokenBusy: boolean
  restartRequired: boolean
  onCopy: (hint: ConnectionHint) => void
  onCopyText: (value: string) => void
  onModeChange: (mode: 'off' | 'lan' | 'tailnet') => void
  onRegenerateToken: () => void
}

export default function CompanionTab({
  hints,
  loading,
  copiedUrl,
  companionMode,
  mobileDeviceToken,
  busy,
  tokenBusy,
  restartRequired,
  onCopy,
  onCopyText,
  onModeChange,
  onRegenerateToken,
}: CompanionTabProps) {
  const enabled = companionMode !== 'off'
  const qrCanvasRef = useRef<HTMLCanvasElement>(null)

  // QR code payload
  const qrPayload = JSON.stringify({
    baseUrl: typeof window !== 'undefined' ? window.location.origin : '',
    deviceToken: mobileDeviceToken,
  })

  // Generate QR code on canvas
  useEffect(() => {
    const canvas = qrCanvasRef.current
    if (!canvas || !mobileDeviceToken) return

    try {
      const matrix = encodeQR(qrPayload)
      drawQRCode(canvas, matrix, 200)
    } catch (err) {
      console.error('[CompanionTab] QR generation failed', err)
    }
  }, [qrPayload, mobileDeviceToken])

  // Mask token for display: show first 4 and last 4 chars
  const maskedToken = mobileDeviceToken
    ? mobileDeviceToken.length > 8
      ? `${mobileDeviceToken.slice(0, 4)}…${mobileDeviceToken.slice(-4)}`
      : mobileDeviceToken
    : ''

  return (
    <div className="flex flex-col gap-3">
      {/* Warning banner when companion mode is enabled */}
      {enabled && (
        <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 flex-none" />
          <div className="min-w-0">
            <p className="text-xs font-semibold">网络暴露提醒</p>
            <p className="mt-0.5 text-[11px] leading-4">
              开启同伴连接后，服务器将对网络暴露
              {companionMode === 'tailnet' ? '（通过 Tailscale 网络）' : '（局域网模式）'}
              。请确保网络环境安全可信。
            </p>
          </div>
        </div>
      )}

      {/* Restart reminder */}
      {restartRequired && (
        <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 flex-none" />
          <div className="min-w-0">
            <p className="text-xs font-semibold">请重启桌面端 App</p>
            <p className="mt-0.5 text-[11px] leading-4">
              修改同伴连接模式后，监听地址需要重启后才会生效。
            </p>
          </div>
        </div>
      )}

      {/* Companion mode dropdown */}
      <section className="rounded-lg border bg-muted/30 p-3">
        <div className="flex items-center gap-2 mb-3">
          <Smartphone className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">同伴模式</h3>
        </div>
        <div className="grid gap-2">
          <label className="text-xs font-medium">连接模式</label>
          <select
            value={companionMode}
            onChange={(e) => onModeChange(e.target.value as 'off' | 'lan' | 'tailnet')}
            disabled={busy}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="off">关闭（不监听）</option>
            <option value="lan">局域网（LAN）</option>
            <option value="tailnet">Tailscale 网络</option>
          </select>
          <p className="text-[11px] leading-4 text-muted-foreground">
            {companionMode === 'off'
              ? '移动端同伴功能关闭，服务器不会对外监听。'
              : companionMode === 'lan'
                ? '仅监听局域网地址（127.0.0.1 及 LAN IP），适合本地调试。'
                : '监听 Tailscale 网络地址，可通过 Tailnet 从任何地方安全连接。'}
          </p>
        </div>
      </section>

      {/* Device token section */}
      <section className="rounded-lg border bg-muted/30 p-3">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">设备令牌</h3>
        </div>

        {mobileDeviceToken ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 rounded-md border bg-background px-3 py-2">
              <code className="flex-1 text-xs font-mono truncate select-all">{maskedToken}</code>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="复制设备 token"
                title="复制 token"
                onClick={() => onCopyText(mobileDeviceToken)}
              >
                {copiedUrl === mobileDeviceToken ? (
                  <Check className="size-4" />
                ) : (
                  <Clipboard className="size-4" />
                )}
              </Button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={tokenBusy}
              onClick={onRegenerateToken}
              className="self-start"
            >
              {tokenBusy ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCw className="size-3.5" />}
              重新生成令牌
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            正在生成令牌…
          </div>
        )}
      </section>

      {/* QR Code section */}
      {mobileDeviceToken && (
        <section className="rounded-lg border bg-muted/30 p-3">
          <div className="flex items-center gap-2 mb-3">
            <QrCode className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">扫码配对</h3>
          </div>
          <p className="mb-3 text-[11px] leading-4 text-muted-foreground">
            使用移动端 App 扫描下方二维码即可自动填入服务器地址和设备令牌。
          </p>
          <div className="flex justify-center rounded-md border bg-white p-2">
            <canvas
              ref={qrCanvasRef}
              className="size-[200px]"
              aria-label="同伴连接二维码"
            />
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground text-center truncate">
            {qrPayload.length > 60 ? `${qrPayload.slice(0, 60)}…` : qrPayload}
          </p>
        </section>
      )}

      {/* Connection hints */}
      {loading ? (
        <div className="flex h-16 items-center justify-center">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {hints.map((hint) => (
            <div
              key={hint.url}
              className="flex items-center gap-2 rounded-md border bg-background px-2 py-2"
            >
              {hintIcon(hint.kind)}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{hint.label}</span>
                  {hint.interfaceName && (
                    <span className="text-[10px] text-muted-foreground">{hint.interfaceName}</span>
                  )}
                </div>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{hint.url}</p>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`复制 ${hint.label} 地址`}
                title="复制"
                onClick={() => onCopy(hint)}
              >
                {copiedUrl === hint.url ? <Check className="size-4" /> : <Clipboard className="size-4" />}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
