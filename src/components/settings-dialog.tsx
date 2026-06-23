'use client'

import {
  AlertTriangle,
  Check,
  Clipboard,
  Eye,
  EyeOff,
  FolderUp,
  Info,
  KeyRound,
  Loader2,
  Monitor,
  Network,
  Plus,
  Power,
  RotateCw,
  Server,
  Settings as SettingsIcon,
  Smartphone,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { AppSettingsRow } from '@/db/schema'
import {
  fetchAppSettings,
  fetchConnectionHints,
  regenerateMobileDeviceToken,
  updateAppSettings,
  type AppSettingsPatchBody,
  type ConnectionHint,
} from '@/lib/api'
import { subscribeUiCommand } from '@/lib/ui-command-events'

interface SettingsForm {
  anthropicApiKey: string
  anthropicBaseUrl: string
  openaiApiKey: string
  deepseekApiKey: string
  arkApiKey: string
  companionMode: 'off' | 'lan' | 'tailnet'
  mobileDeviceToken: string
  deploymentPublishEnabled: boolean
  deploymentPublishDir: string
  deploymentPublicBaseUrl: string
}

// ==================== QR Code Generator (Pure JS / Canvas) ====================

/** GF(256) log/exp tables for Reed-Solomon error correction */
const QR_EXP: number[] = new Array(512)
const QR_LOG: number[] = new Array(256)
;(() => {
  let x = 1
  for (let i = 0; i < 255; i++) {
    QR_EXP[i] = x
    QR_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d // GF(256) primitive polynomial: x^8 + x^4 + x^3 + x^2 + 1
  }
  for (let i = 255; i < 512; i++) QR_EXP[i] = QR_EXP[i - 255]
})()

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return QR_EXP[QR_LOG[a] + QR_LOG[b]]
}

/** EC codewords per block (EC level M), versions 1-10 */
const EC_COUNT_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]

/** Generator polynomial for given degree */
function rsGeneratorPoly(degree: number): number[] {
  let result = [1]
  for (let i = 0; i < degree; i++) {
    const alpha = QR_EXP[i]
    const next = new Array<number>(result.length + 1).fill(0)
    for (let j = 0; j < result.length; j++) {
      next[j] ^= gfMul(result[j], alpha)
      next[j + 1] ^= result[j]
    }
    result = next
  }
  return result
}

/** Reed-Solomon encoding: returns [data..., ec...] */
function rsEncode(data: number[], ecCount: number): number[] {
  if (ecCount === 0) return [...data]
  const gen = rsGeneratorPoly(ecCount)
  const msg = [...data, ...new Array(ecCount).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const factor = msg[i]
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], factor)
      }
    }
  }
  return [...data, ...msg.slice(data.length)]
}

/** Alignment pattern positions for versions 2-10 */
const ALIGNMENT_POS: Record<number, number[]> = {
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
}

/** Build a blank QR matrix with finder patterns, timing patterns, and alignment patterns */
function buildMatrix(version: number): number[][] {
  const size = 17 + 4 * version
  const m: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1))

  // --- Finder patterns (three corners) ---
  const placeFinder = (row: number, col: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const v = (r === 0 || r === 6 || c === 0 || c === 6) ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
          ? 1
          : 0
        m[row + r][col + c] = v
      }
    }
  }
  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // --- Separators around finder patterns ---
  for (let i = 0; i < 8; i++) {
    // top-left vertical
    if (i < size) m[i][7] = 0
    // top-left horizontal
    if (i < size) m[7][i] = 0
    // top-right vertical
    if (i < size) m[i][size - 8] = 0
    // top-right horizontal
    if (i < size) m[7][size - 1 - i] = 0
    // bottom-left vertical
    if (size - 8 + i < size) m[size - 8 + i][7] = 0
    // bottom-left horizontal
    if (size - 8 + i >= 0 && size - 8 + i < size) m[size - 8 + i][0] = 0
  }

  // --- Timing patterns ---
  for (let i = 8; i < size - 8; i++) {
    m[6][i] = i % 2 === 0 ? 1 : 0
    m[i][6] = i % 2 === 0 ? 1 : 0
  }

  // --- Dark module ---
  m[size - 8][8] = 1

  // --- Alignment patterns (version >= 2) ---
  if (version >= 2) {
    const positions = ALIGNMENT_POS[version]
    if (positions) {
      for (const row of positions) {
        for (const col of positions) {
          // Skip if overlaps with finder patterns
          if ((row < 9 && col < 9) || (row < 9 && col > size - 9) || (row > size - 9 && col < 9)) {
            continue
          }
          for (let r = -2; r <= 2; r++) {
            for (let c = -2; c <= 2; c++) {
              const vr = row + r
              const vc = col + c
              if (vr >= 0 && vr < size && vc >= 0 && vc < size) {
                const v = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0) ? 1 : 0
                if (m[vr][vc] === -1) m[vr][vc] = v
              }
            }
          }
        }
      }
    }
  }

  return m
}

/** Place data/EC codewords into the QR matrix (bits left-to-right in each byte) */
function placeData(matrix: number[][], data: number[], ec: number[]): void {
  const size = matrix.length
  const codewords = [...data, ...ec]
  const bits: number[] = []
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) {
      bits.push((cw >> b) & 1)
    }
  }

  let bitIdx = 0
  let col = size - 1
  let upward = true

  while (col > 0) {
    if (col === 6) col-- // skip vertical timing pattern column

    for (let row = upward ? size - 1 : 0; upward ? row >= 0 : row < size; row += upward ? -1 : 1) {
      for (let c = col; c > col - 2; c--) {
        if (matrix[row][c] === -1) {
          if (bitIdx < bits.length) {
            matrix[row][c] = bits[bitIdx++]
          } else {
            matrix[row][c] = 0
          }
        }
      }
    }

    upward = !upward
    col -= 2
  }
}

/** Compute penalty score for a mask pattern */
function maskPenalty(matrix: number[][]): number {
  const size = matrix.length
  let penalty = 0

  // Adjacent modules in rows
  for (let r = 0; r < size; r++) {
    let run = 0
    let last = -1
    for (let c = 0; c < size; c++) {
      if (matrix[r][c] === last) {
        run++
      } else {
        if (run >= 5) penalty += run - 2
        run = 1
        last = matrix[r][c]
      }
    }
    if (run >= 5) penalty += run - 2
  }

  // Adjacent modules in columns
  for (let c = 0; c < size; c++) {
    let run = 0
    let last = -1
    for (let r = 0; r < size; r++) {
      if (matrix[r][c] === last) {
        run++
      } else {
        if (run >= 5) penalty += run - 2
        run = 1
        last = matrix[r][c]
      }
    }
    if (run >= 5) penalty += run - 2
  }

  // 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      if (
        matrix[r][c] === matrix[r][c + 1] &&
        matrix[r][c] === matrix[r + 1][c] &&
        matrix[r][c] === matrix[r + 1][c + 1]
      ) {
        penalty += 3
      }
    }
  }

  // Finder-like patterns
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size - 10; c++) {
      if (
        matrix[r][c] === 1 &&
        matrix[r][c + 1] === 0 &&
        matrix[r][c + 2] === 1 &&
        matrix[r][c + 3] === 1 &&
        matrix[r][c + 4] === 1 &&
        matrix[r][c + 5] === 0 &&
        matrix[r][c + 6] === 1 &&
        matrix[r][c + 7] === 0 &&
        matrix[r][c + 8] === 0 &&
        matrix[r][c + 9] === 0 &&
        matrix[r][c + 10] === 0
      ) {
        penalty += 40
      }
      if (
        matrix[r][c] === 0 &&
        matrix[r][c + 1] === 0 &&
        matrix[r][c + 2] === 0 &&
        matrix[r][c + 3] === 0 &&
        matrix[r][c + 4] === 1 &&
        matrix[r][c + 5] === 0 &&
        matrix[r][c + 6] === 1 &&
        matrix[r][c + 7] === 1 &&
        matrix[r][c + 8] === 1 &&
        matrix[r][c + 9] === 0 &&
        matrix[r][c + 10] === 1
      ) {
        penalty += 40
      }
    }
  }

  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size - 10; r++) {
      if (
        matrix[r][c] === 1 &&
        matrix[r + 1][c] === 0 &&
        matrix[r + 2][c] === 1 &&
        matrix[r + 3][c] === 1 &&
        matrix[r + 4][c] === 1 &&
        matrix[r + 5][c] === 0 &&
        matrix[r + 6][c] === 1 &&
        matrix[r + 7][c] === 0 &&
        matrix[r + 8][c] === 0 &&
        matrix[r + 9][c] === 0 &&
        matrix[r + 10][c] === 0
      ) {
        penalty += 40
      }
    }
  }

  // Dark/light imbalance
  let dark = 0
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c] === 1) dark++
    }
  }
  const pct = (dark * 100) / (size * size)
  penalty += Math.abs(Math.floor(pct / 5) - 10) * 10

  return penalty
}

/** Mask pattern functions (mask 0-7) */
function applyMask(matrix: number[][], maskPattern: number): number[][] {
  const size = matrix.length
  const result = matrix.map((row) => [...row])

  const maskFn = (r: number, c: number): boolean => {
    switch (maskPattern) {
      case 0: return (r + c) % 2 === 0
      case 1: return r % 2 === 0
      case 2: return c % 3 === 0
      case 3: return (r + c) % 3 === 0
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
      default: return false
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Only mask data modules (those set to 0 or 1, not function patterns)
      if (result[r][c] >= 0 && maskFn(r, c)) {
        result[r][c] ^= 1
      }
    }
  }

  return result
}

/** BCH (15,5) encoding for format info */
function bch15_5(data: number): number {
  let d = data << 10
  const gen = 0b10100110111 // generator polynomial: x^10 + x^8 + x^5 + x^4 + x^2 + x + 1
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) {
      d ^= gen << i
    }
  }
  return ((data << 10) | (d & 0x3ff)) ^ 0x5412 // XOR with mask pattern 101010000010010
}

/** Place format info around finder patterns */
function placeFormatInfo(matrix: number[][], ecLevel: number, maskPattern: number): void {
  const size = matrix.length
  // EC level M = 0, format = (ecLevel << 3) | maskPattern
  const fmtData = bch15_5((ecLevel << 3) | maskPattern)

  const set = (r: number, c: number, bit: number) => {
    if (matrix[r][c] === -1) matrix[r][c] = bit
  }

  for (let i = 0; i < 15; i++) {
    const bit = (fmtData >> i) & 1

    // Around top-left finder
    if (i < 6) set(i, 8, bit)
    else if (i < 8) set(i + 1, 8, bit)
    else set(size - 15 + i, 8, bit)

    if (i < 8) set(8, size - 1 - i, bit)
    else if (i < 9) set(8, 15 - i, bit)
    else set(8, 14 - i, bit)
  }
}

/** Determine QR version for given data length (byte mode, EC level M) */
function selectVersion(dataLen: number): number {
  const caps = [0, 16, 28, 44, 64, 86, 108, 124, 154, 182, 216]
  for (let v = 1; v < caps.length; v++) {
    if (caps[v] >= dataLen) return v
  }
  // Fallback for longer data: version 10 can hold 216 bytes
  if (dataLen <= 216) return 10
  throw new Error('QR data too long (max 216 bytes in byte mode)')
}

/** Encode text as QR code matrix */
function encodeQR(text: string): number[][] {
  // Byte mode encoding
  const encoder = new TextEncoder()
  const bytes = encoder.encode(text)
  const dataLen = bytes.length

  const version = selectVersion(dataLen)
  const ecCount = EC_COUNT_M[version]

  // Build bit stream: mode indicator (0100) + count (8 bits) + raw bytes + terminator + padding
  const bits: number[] = []

  // Mode: byte = 0100
  bits.push(0, 1, 0, 0)

  // Character count (8 bits for version 1-9)
  for (let i = 7; i >= 0; i--) bits.push((dataLen >> i) & 1)

  // Data bytes
  for (const b of bytes) {
    for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1)
  }

  // Terminator: up to 4 zero bits
  const totalBits = 8 * dataLen // actual data bits needed
  const capacity = 8 * dataLen // we match version to capacity
  // Byte mode: 4 (mode) + 8 (count) + data*8 bits
  const usedBits = 4 + 8 + totalBits
  // Terminator
  const termLen = Math.min(4, capacity * 8 - usedBits)
  for (let i = 0; i < termLen; i++) bits.push(0)

  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0)

  // Pad bytes: 11101100, 00010001 alternating
  const padBytes = [0xec, 0x11]
  let padIdx = 0
  while (bits.length < capacity * 8) {
    const pb = padBytes[padIdx % 2]
    for (let i = 7; i >= 0; i--) bits.push((pb >> i) & 1)
    padIdx++
  }

  // Convert bits to codeword bytes
  const dataCodewords: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0
    for (let j = 0; j < 8; j++) {
      cw = (cw << 1) | bits[i + j]
    }
    dataCodewords.push(cw)
  }

  // Error correction
  const full = rsEncode(dataCodewords, ecCount)
  const data = full.slice(0, dataCodewords.length)
  const ec = full.slice(dataCodewords.length)

  // Build matrix
  const matrix = buildMatrix(version)

  // Place data
  placeData(matrix, data, ec)

  // Try all masks, pick best
  let bestMask = 0
  let bestPenalty = Infinity
  let bestMatrix: number[][] = matrix

  for (let mask = 0; mask < 8; mask++) {
    const masked = applyMask(matrix, mask)
    const penalty = maskPenalty(masked)
    if (penalty < bestPenalty) {
      bestPenalty = penalty
      bestMask = mask
      bestMatrix = masked
    }
  }

  // Place format info (EC level M = 0)
  placeFormatInfo(bestMatrix, 0, bestMask)

  // Normalize -1 to 0 for any remaining unset cells
  for (let r = 0; r < bestMatrix.length; r++) {
    for (let c = 0; c < bestMatrix[r].length; c++) {
      if (bestMatrix[r][c] === -1) bestMatrix[r][c] = 0
    }
  }

  return bestMatrix
}

/** Draw QR matrix onto a canvas element */
function drawQRCode(
  canvas: HTMLCanvasElement,
  matrix: number[][],
  size: number,
): void {
  const moduleCount = matrix.length
  const scale = Math.floor(size / moduleCount)
  const padding = Math.floor((size - scale * moduleCount) / 2)

  canvas.width = size
  canvas.height = size

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // White background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)

  // Draw modules
  ctx.fillStyle = '#000000'
  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(padding + c * scale, padding + r * scale, scale, scale)
      }
    }
  }
}

// ==================== End QR Code Generator ====================

/**
 * 全局 API key / endpoint 设置面板。
 *
 * 4 个 provider key + Anthropic 自定义 base URL。明文展示，因为本地单用户场景安全
 * 收益小且会引入 keychain / safeStorage 复杂度（详见 spec / CLAUDE.md §5.4）。
 *
 * 优先级（adapter 侧）：agent.apiKey > app_settings > process.env。
 */
export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hintsLoading, setHintsLoading] = useState(false)
  const [tokenBusy, setTokenBusy] = useState(false)
  const [restartRequired, setRestartRequired] = useState(false)
  const [connectionHints, setConnectionHints] = useState<ConnectionHint[]>([])
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
  const [tab, setTab] = useState('keys')
  const [form, setForm] = useState<SettingsForm>({
    anthropicApiKey: '',
    anthropicBaseUrl: '',
    openaiApiKey: '',
    deepseekApiKey: '',
    arkApiKey: '',
    companionMode: 'off',
    mobileDeviceToken: '',
    deploymentPublishEnabled: false,
    deploymentPublishDir: '',
    deploymentPublicBaseUrl: '',
  })
  const [reveal, setReveal] = useState<Record<keyof SettingsForm, boolean>>({
    anthropicApiKey: false,
    anthropicBaseUrl: false,
    openaiApiKey: false,
    deepseekApiKey: false,
    arkApiKey: false,
    companionMode: true,
    mobileDeviceToken: false,
    deploymentPublishEnabled: true,
    deploymentPublishDir: true,
    deploymentPublicBaseUrl: true,
  })

  // Track whether we've already attempted auto-generation for this session
  const autoGeneratedRef = useRef(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false

    void Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setRestartRequired(false)
          setLoading(true)
        }
        return fetchAppSettings()
      })
      .then((s) => {
        if (!cancelled) setForm(rowToForm(s))
      })
      .catch((err) => console.error('[SettingsDialog] load failed', err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    let cancelled = false

    void Promise.resolve()
      .then(() => {
        if (!cancelled) setHintsLoading(true)
        return fetchConnectionHints()
      })
      .then((hints) => {
        if (!cancelled) setConnectionHints(hints)
      })
      .catch((err) => console.error('[SettingsDialog] load connection hints failed', err))
      .finally(() => {
        if (!cancelled) setHintsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open])

  // Auto-generate mobile device token when visiting companion tab and none exists
  useEffect(() => {
    if (!open || tab !== 'companion') return
    if (autoGeneratedRef.current) return
    if (form.mobileDeviceToken) return // already has a token
    if (busy || tokenBusy) return

    autoGeneratedRef.current = true
    setTokenBusy(true)
    regenerateMobileDeviceToken()
      .then((next) => {
        setForm(rowToForm(next))
      })
      .catch((err) => console.error('[SettingsDialog] auto-generate token failed', err))
      .finally(() => setTokenBusy(false))
  }, [open, tab, form.mobileDeviceToken, busy, tokenBusy])

  // Reset auto-generation flag when dialog closes
  useEffect(() => {
    if (!open) autoGeneratedRef.current = false
  }, [open])

  const handleSave = async () => {
    if (busy) return
    setBusy(true)
    try {
      // 空串归一 null，明确「清空」语义
      const patch: AppSettingsPatchBody = {
        anthropicApiKey: form.anthropicApiKey.trim() || null,
        anthropicBaseUrl: form.anthropicBaseUrl.trim() || null,
        openaiApiKey: form.openaiApiKey.trim() || null,
        deepseekApiKey: form.deepseekApiKey.trim() || null,
        arkApiKey: form.arkApiKey.trim() || null,
        companionMode: form.companionMode,
        mobileDeviceToken: form.mobileDeviceToken.trim() || null,
        deploymentPublishEnabled: form.deploymentPublishEnabled,
        deploymentPublishDir: form.deploymentPublishDir.trim() || null,
        deploymentPublicBaseUrl: form.deploymentPublicBaseUrl.trim() || null,
      }
      await updateAppSettings(patch)
      onOpenChange(false)
    } catch (err) {
      console.error('[SettingsDialog] save failed', err)
    } finally {
      setBusy(false)
    }
  }

  const handleCopyHint = async (hint: ConnectionHint) => {
    try {
      await navigator.clipboard.writeText(hint.url)
      setCopiedUrl(hint.url)
      window.setTimeout(() => setCopiedUrl(null), 1200)
    } catch (err) {
      console.error('[SettingsDialog] copy connection hint failed', err)
    }
  }

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedUrl(value)
      window.setTimeout(() => setCopiedUrl(null), 1200)
    } catch (err) {
      console.error('[SettingsDialog] copy text failed', err)
    }
  }

  const handleCompanionModeChange = async (mode: 'off' | 'lan' | 'tailnet') => {
    if (busy) return
    setBusy(true)
    try {
      const next = await updateAppSettings({
        companionMode: mode,
        mobileDeviceToken: form.mobileDeviceToken.trim() || null,
      })
      setForm(rowToForm(next))
      setConnectionHints(await fetchConnectionHints())
      if (form.companionMode !== mode) {
        setRestartRequired(true)
      }
    } catch (err) {
      console.error('[SettingsDialog] companion mode change failed', err)
    } finally {
      setBusy(false)
    }
  }

  const handleRegenerateToken = async () => {
    if (tokenBusy) return
    setTokenBusy(true)
    try {
      const next = await regenerateMobileDeviceToken()
      setForm(rowToForm(next))
    } catch (err) {
      console.error('[SettingsDialog] regenerate mobile token failed', err)
    } finally {
      setTokenBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-h-[calc(100vh-2rem)] max-w-xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <DialogHeader>
          <DialogTitle>设置</DialogTitle>
          <DialogDescription className="sr-only">AgentHub 设置</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex min-h-0 items-center justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs value={tab} onValueChange={setTab} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
            <div className="flex items-center justify-between gap-2">
              <TabsList>
                <TabsTrigger value="keys">
                  <KeyRound className="size-3.5" />
                  供应商 Key
                </TabsTrigger>
                <TabsTrigger value="companion">
                  <Smartphone className="size-3.5" />
                  同伴连接
                </TabsTrigger>
                <TabsTrigger value="publish">
                  <FolderUp className="size-3.5" />
                  发布
                </TabsTrigger>
              </TabsList>
              {tab === 'keys' && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger
                      type="button"
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground"
                      aria-label="供应商 Key 说明"
                    >
                      <Info className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent side="bottom" align="end" className="max-w-72 whitespace-normal text-left leading-5">
                      填写常用供应商的 API Key。填写后将覆盖系统环境变量；留空则继续使用环境变量（如有）。
                      Agent 设置中单独配置的 Key 仍然优先级最高。
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            <div className="min-h-0 overflow-y-auto pr-1">
              <TabsContent value="keys" className="mt-0 flex flex-col gap-3 py-1">
                <KeyField
                  label="Anthropic API Key"
                  hint="用于 Claude Code adapter / custom anthropic provider。"
                  value={form.anthropicApiKey}
                  reveal={reveal.anthropicApiKey}
                  onChange={(v) => setForm((f) => ({ ...f, anthropicApiKey: v }))}
                  onToggleReveal={() =>
                    setReveal((r) => ({ ...r, anthropicApiKey: !r.anthropicApiKey }))
                  }
                />
                <KeyField
                  label="Anthropic Base URL（可选）"
                  hint="走第三方网关时填，如 https://anyrouter.top；留空走官方 endpoint。"
                  type="text"
                  value={form.anthropicBaseUrl}
                  reveal
                  onChange={(v) => setForm((f) => ({ ...f, anthropicBaseUrl: v }))}
                />
                <KeyField
                  label="OpenAI API Key"
                  value={form.openaiApiKey}
                  reveal={reveal.openaiApiKey}
                  onChange={(v) => setForm((f) => ({ ...f, openaiApiKey: v }))}
                  onToggleReveal={() => setReveal((r) => ({ ...r, openaiApiKey: !r.openaiApiKey }))}
                />
                <KeyField
                  label="DeepSeek API Key"
                  value={form.deepseekApiKey}
                  reveal={reveal.deepseekApiKey}
                  onChange={(v) => setForm((f) => ({ ...f, deepseekApiKey: v }))}
                  onToggleReveal={() => setReveal((r) => ({ ...r, deepseekApiKey: !r.deepseekApiKey }))}
                />
                <KeyField
                  label="Volcano Ark API Key"
                  value={form.arkApiKey}
                  reveal={reveal.arkApiKey}
                  onChange={(v) => setForm((f) => ({ ...f, arkApiKey: v }))}
                  onToggleReveal={() => setReveal((r) => ({ ...r, arkApiKey: !r.arkApiKey }))}
                />
              </TabsContent>

              <TabsContent value="companion" className="mt-0 py-1">
                <CompanionTab
                  hints={connectionHints}
                  loading={hintsLoading}
                  copiedUrl={copiedUrl}
                  companionMode={form.companionMode}
                  mobileDeviceToken={form.mobileDeviceToken}
                  busy={busy}
                  tokenBusy={tokenBusy}
                  restartRequired={restartRequired}
                  onCopy={(hint) => void handleCopyHint(hint)}
                  onCopyText={(value) => void handleCopyText(value)}
                  onModeChange={(mode) => void handleCompanionModeChange(mode)}
                  onRegenerateToken={() => void handleRegenerateToken()}
                />
              </TabsContent>

              <TabsContent value="publish" className="mt-0 py-1">
                <DeploymentPublishSettings
                  enabled={form.deploymentPublishEnabled}
                  publishDir={form.deploymentPublishDir}
                  publicBaseUrl={form.deploymentPublicBaseUrl}
                  onEnabledChange={(deploymentPublishEnabled) =>
                    setForm((f) => ({ ...f, deploymentPublishEnabled }))
                  }
                  onPublishDirChange={(deploymentPublishDir) =>
                    setForm((f) => ({ ...f, deploymentPublishDir }))
                  }
                  onPublicBaseUrlChange={(deploymentPublicBaseUrl) =>
                    setForm((f) => ({ ...f, deploymentPublicBaseUrl }))
                  }
                />
              </TabsContent>
            </div>
          </Tabs>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            取消
          </Button>
          <Button onClick={() => void handleSave()} disabled={busy || loading}>
            {busy ? '保存中…' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CompanionTab({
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
}: {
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
}) {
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

function DeploymentPublishSettings({
  enabled,
  publishDir,
  publicBaseUrl,
  onEnabledChange,
  onPublishDirChange,
  onPublicBaseUrlChange,
}: {
  enabled: boolean
  publishDir: string
  publicBaseUrl: string
  onEnabledChange: (enabled: boolean) => void
  onPublishDirChange: (value: string) => void
  onPublicBaseUrlChange: (value: string) => void
}) {
  return (
    <section className="rounded-lg border bg-muted/30 p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderUp className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">外部静态发布</h3>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onEnabledChange(event.currentTarget.checked)}
            className="size-4 rounded border-input accent-primary"
          />
          启用
        </label>
      </div>

      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <label className="text-xs font-medium">发布目录</label>
          <Input
            value={publishDir}
            onChange={(event) => onPublishDirChange(event.target.value)}
            placeholder="D:\\sites\\agenthub"
          />
          <p className="text-[11px] leading-4 text-muted-foreground">
            AgentHub 会写入该目录下的 dep_xxx 子目录。
          </p>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium">公开根 URL</label>
          <Input
            value={publicBaseUrl}
            onChange={(event) => onPublicBaseUrlChange(event.target.value)}
            placeholder="https://example.com/apps"
          />
          <p className="text-[11px] leading-4 text-muted-foreground">
            部署卡片会返回公开根 URL 加 deployment id 的地址。
          </p>
        </div>
      </div>
    </section>
  )
}

function hintIcon(kind: ConnectionHint['kind']) {
  switch (kind) {
    case 'tailscale':
    case 'lan':
      return <Network className="size-4 flex-none text-muted-foreground" />
    case 'local':
      return <Monitor className="size-4 flex-none text-muted-foreground" />
  }
}

function KeyField({
  label,
  hint,
  value,
  reveal,
  type = 'password',
  onChange,
  onToggleReveal,
}: {
  label: string
  hint?: string
  value: string
  reveal: boolean
  type?: 'password' | 'text'
  onChange: (v: string) => void
  onToggleReveal?: () => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium">{label}</label>
      <div className="relative">
        <Input
          type={type === 'text' || reveal ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className={onToggleReveal ? 'pr-9 font-mono text-xs' : 'font-mono text-xs'}
        />
        {onToggleReveal && (
          <button
            type="button"
            onClick={onToggleReveal}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            title={reveal ? '隐藏' : '显示'}
          >
            {reveal ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </button>
        )}
      </div>
      {hint && <p className="text-[10px] text-muted-foreground/80">{hint}</p>}
    </div>
  )
}

/** 设置 button 入口，挂在 Sidebar header。 */
export function SettingsButton() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    return subscribeUiCommand((command) => {
      if (command === 'open-settings') setOpen(true)
    })
  }, [])

  return (
    <>
      <Button
        size="icon"
        variant="ghost"
        className="group"
        onClick={() => setOpen(true)}
        title="API 设置"
        aria-label="API 设置"
      >
        <SettingsIcon className="size-4 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:rotate-45 motion-safe:group-active:scale-90" />
      </Button>
      <SettingsDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

function rowToForm(row: AppSettingsRow): SettingsForm {
  return {
    anthropicApiKey: row.anthropicApiKey ?? '',
    anthropicBaseUrl: row.anthropicBaseUrl ?? '',
    openaiApiKey: row.openaiApiKey ?? '',
    deepseekApiKey: row.deepseekApiKey ?? '',
    arkApiKey: row.arkApiKey ?? '',
    companionMode: row.companionMode,
    mobileDeviceToken: row.mobileDeviceToken ?? '',
    deploymentPublishEnabled: row.deploymentPublishEnabled,
    deploymentPublishDir: row.deploymentPublishDir ?? '',
    deploymentPublicBaseUrl: row.deploymentPublicBaseUrl ?? '',
  }
}
