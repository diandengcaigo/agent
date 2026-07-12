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
  QrCode,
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
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { AppSettingsRow, McpServerRow } from '@/db/schema'
import {
  createMcpServer,
  deleteMcpServer,
  fetchAppSettings,
  fetchConnectionHints,
  fetchMcpServers,
  previewMcpServerTools,
  startMcpServerOAuth,
  regenerateMobileDeviceToken,
  updateAppSettings,
  updateMcpServer,
  type AppSettingsPatchBody,
  type ConnectionHint,
  type McpServerPreviewResult,
} from '@/lib/api'
import { subscribeUiCommand } from '@/lib/ui-command-events'
import {
  assessMcpCommandRisk,
  isMcpCommandRiskAcknowledgementRequired,
  type McpCommandRisk,
} from '@/shared/mcp-command-risk'
import { isEnabled } from '@/config/features'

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

interface McpServerForm {
  name: string
  transport: 'stdio' | 'sse'
  command: string
  argsText: string
  envText: string
  url: string
  headersText: string
  authType: 'none' | 'oauth_client_credentials' | 'oauth_authorization_code'
  oauthClientId: string
  oauthClientSecret: string
  oauthScope: string
  oauthRedirectUri: string
  trust: 'always' | 'ask'
  enabled: boolean
}

const EMPTY_MCP_FORM: McpServerForm = {
  name: '',
  transport: 'stdio',
  command: '',
  argsText: '',
  envText: '',
  url: '',
  headersText: '',
  authType: 'none',
  oauthClientId: '',
  oauthClientSecret: '',
  oauthScope: '',
  oauthRedirectUri: '',
  trust: 'ask',
  enabled: true,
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
  const [mcpServers, setMcpServers] = useState<McpServerRow[]>([])
  const [mcpLoading, setMcpLoading] = useState(false)
  const [mcpBusy, setMcpBusy] = useState(false)
  const [mcpError, setMcpError] = useState<string | null>(null)
  const [mcpEditingId, setMcpEditingId] = useState<string | null>(null)
  const [mcpForm, setMcpForm] = useState<McpServerForm>(EMPTY_MCP_FORM)
  const [mcpPreviewBusyId, setMcpPreviewBusyId] = useState<string | null>(null)
  const [mcpOAuthBusyId, setMcpOAuthBusyId] = useState<string | null>(null)
  const [mcpPreviewById, setMcpPreviewById] = useState<Record<string, McpServerPreviewResult>>({})
  const [mcpRiskAcknowledged, setMcpRiskAcknowledged] = useState(false)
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
        if (!cancelled) setMcpLoading(true)
        return fetchMcpServers()
      })
      .then((servers) => {
        if (!cancelled) setMcpServers(servers)
      })
      .catch((err) => {
        console.error('[SettingsDialog] load MCP servers failed', err)
        if (!cancelled) setMcpError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setMcpLoading(false)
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

  const handleEditMcpServer = (server: McpServerRow) => {
    setMcpEditingId(server.id)
    setMcpError(null)
    setMcpRiskAcknowledged(false)
    setMcpForm({
      name: server.name,
      transport: server.transport,
      command: server.command ?? '',
      argsText: (server.args ?? []).join('\n'),
      envText: recordToLines(server.env),
      url: server.url ?? '',
      headersText: recordToLines(server.headers),
      authType: server.authType ?? 'none',
      oauthClientId: server.oauthClientId ?? '',
      oauthClientSecret: server.oauthClientSecret ?? '',
      oauthScope: server.oauthScope ?? '',
      oauthRedirectUri: server.oauthRedirectUri ?? '',
      trust: server.trust,
      enabled: server.enabled,
    })
  }

  const handleResetMcpForm = () => {
    setMcpEditingId(null)
    setMcpError(null)
    setMcpRiskAcknowledged(false)
    setMcpForm(EMPTY_MCP_FORM)
  }

  const handleMcpFormChange = (next: McpServerForm) => {
    setMcpRiskAcknowledged(false)
    setMcpForm(next)
  }

  const handleSubmitMcpServer = async () => {
    if (mcpBusy) return
    setMcpBusy(true)
    setMcpError(null)
    try {
      const payload = {
        ...mcpFormToPayload(mcpForm),
        riskAcknowledged: mcpRiskAcknowledged,
      }
      const saved = mcpEditingId
        ? await updateMcpServer(mcpEditingId, payload)
        : await createMcpServer(payload)
      setMcpServers((servers) => {
        if (!mcpEditingId) return [saved, ...servers]
        return servers.map((server) => (server.id === saved.id ? saved : server))
      })
      handleResetMcpForm()
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : String(err))
    } finally {
      setMcpBusy(false)
    }
  }

  const handleToggleMcpServer = async (server: McpServerRow) => {
    if (mcpBusy) return
    setMcpBusy(true)
    setMcpError(null)
    try {
      const saved = await updateMcpServer(server.id, { enabled: !server.enabled })
      setMcpServers((servers) => servers.map((item) => (item.id === saved.id ? saved : item)))
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : String(err))
    } finally {
      setMcpBusy(false)
    }
  }

  const handleDeleteMcpServer = async (server: McpServerRow) => {
    if (mcpBusy) return
    setMcpBusy(true)
    setMcpError(null)
    try {
      await deleteMcpServer(server.id)
      setMcpServers((servers) => servers.filter((item) => item.id !== server.id))
      if (mcpEditingId === server.id) handleResetMcpForm()
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : String(err))
    } finally {
      setMcpBusy(false)
    }
  }

  const handlePreviewMcpServer = async (server: McpServerRow) => {
    if (mcpPreviewBusyId) return
    setMcpPreviewBusyId(server.id)
    setMcpError(null)
    try {
      const preview = await previewMcpServerTools(server.id)
      setMcpPreviewById((current) => ({ ...current, [server.id]: preview }))
    } catch (err) {
      setMcpPreviewById((current) => ({
        ...current,
        [server.id]: { ok: false, error: err instanceof Error ? err.message : String(err) },
      }))
    } finally {
      setMcpPreviewBusyId(null)
    }
  }

  const handleStartBrowserOAuth = async (server: McpServerRow) => {
    if (mcpOAuthBusyId) return
    setMcpOAuthBusyId(server.id)
    setMcpError(null)
    try {
      const result = await startMcpServerOAuth(server.id)
      const target = result.status === 'REDIRECT' ? result.authorizationUrl : null
      if (target) {
        const opened = window.open(target, '_blank', 'noopener,noreferrer')
        if (!opened) window.location.assign(target)
      }
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : String(err))
    } finally {
      setMcpOAuthBusyId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="grid h-[min(92vh,60rem)] max-h-[calc(100vh-2rem)] w-[min(96vw,98rem)] min-w-[min(78rem,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border border-slate-200/70 bg-[linear-gradient(180deg,rgba(248,250,252,0.98),rgba(241,245,249,0.92))] p-0 text-slate-900 shadow-[0_30px_100px_rgba(15,23,42,0.18)] backdrop-blur-xl"
      >
        <DialogHeader className="border-b border-slate-200/80 px-6 py-5">
          <div className="flex items-start justify-between gap-8">
            <div className="min-w-0 space-y-3">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-slate-500">
                <span className="inline-flex size-2 rounded-full bg-sky-500" />
                Control Center
              </div>
              <div className="min-w-0 space-y-2">
                <DialogTitle className="text-2xl font-semibold tracking-tight text-slate-950">
                  设置
                </DialogTitle>
                <DialogDescription className="max-w-2xl text-sm leading-6 text-slate-500">
                  统一管理供应商 Key、同伴连接、发布和外部 MCP。布局按工作台重构，重点信息更集中，长表单更适合大屏浏览。
                </DialogDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm">
                  Key {4} 组
                </div>
                <div className="rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm">
                  同伴 {isEnabled('mobileApi') ? (form.companionMode === 'off' ? '关闭' : form.companionMode === 'lan' ? 'LAN' : 'Tailnet') : '隐藏'}
                </div>
                <div className="rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm">
                  MCP {isEnabled('mcpExternalTools') ? `${mcpServers.length} 项` : '隐藏'}
                </div>
                {restartRequired ? (
                  <div className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-800 shadow-sm">
                    需要重启
                  </div>
                ) : null}
              </div>
            </div>
            {tab === 'keys' ? (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger
                    type="button"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-500 shadow-sm transition hover:border-slate-300 hover:text-slate-900"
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
            ) : (
              <div className="hidden size-8 shrink-0 rounded-full border border-slate-200 bg-white/60 shadow-sm sm:block" />
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex min-h-0 items-center justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs value={tab} onValueChange={setTab} className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)]">
            <div className="grid min-h-0 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside className="flex min-h-0 flex-col border-b border-slate-200/80 bg-slate-50/70 px-4 py-4 lg:border-b-0 lg:border-r lg:px-4 lg:py-5">
                <TabsList className="mt-4 grid w-full gap-2 rounded-none bg-transparent p-0">
                  <TabsTrigger
                    value="keys"
                    className="group w-full justify-start rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-white data-[state=active]:border-sky-200 data-[state=active]:bg-white data-[state=active]:shadow-[0_10px_30px_rgba(59,130,246,0.12)]"
                  >
                    <span className="flex size-8 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 group-data-[state=active]:bg-sky-50 group-data-[state=active]:text-sky-700 group-data-[state=active]:ring-sky-100">
                      <KeyRound className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900">供应商 Key</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                        API Key、网关地址和环境变量优先级
                      </span>
                    </span>
                  </TabsTrigger>
                  {isEnabled('mobileApi') && (
                    <TabsTrigger
                      value="companion"
                      className="group w-full justify-start rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-white data-[state=active]:border-sky-200 data-[state=active]:bg-white data-[state=active]:shadow-[0_10px_30px_rgba(59,130,246,0.12)]"
                    >
                      <span className="flex size-8 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 group-data-[state=active]:bg-sky-50 group-data-[state=active]:text-sky-700 group-data-[state=active]:ring-sky-100">
                        <Smartphone className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-900">同伴连接</span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                          局域网 / Tailnet 暴露、设备令牌和二维码
                        </span>
                      </span>
                    </TabsTrigger>
                  )}
                  <TabsTrigger
                    value="publish"
                    className="group w-full justify-start rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-white data-[state=active]:border-sky-200 data-[state=active]:bg-white data-[state=active]:shadow-[0_10px_30px_rgba(59,130,246,0.12)]"
                  >
                    <span className="flex size-8 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 group-data-[state=active]:bg-sky-50 group-data-[state=active]:text-sky-700 group-data-[state=active]:ring-sky-100">
                      <FolderUp className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900">发布</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                        站点发布目录、公开地址与访问面板
                      </span>
                    </span>
                  </TabsTrigger>
                  {isEnabled('mcpExternalTools') && (
                    <TabsTrigger
                      value="mcp"
                      className="group w-full justify-start rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-white data-[state=active]:border-sky-200 data-[state=active]:bg-white data-[state=active]:shadow-[0_10px_30px_rgba(59,130,246,0.12)]"
                    >
                      <span className="flex size-8 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 group-data-[state=active]:bg-sky-50 group-data-[state=active]:text-sky-700 group-data-[state=active]:ring-sky-100">
                        <Server className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-900">MCP</span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                          外部 server、授权、预览与启停
                        </span>
                      </span>
                    </TabsTrigger>
                  )}
                </TabsList>

              </aside>

              <div className="min-h-0 p-4 lg:overflow-y-auto lg:p-5">
                <TabsContent value="keys" className="mt-0 h-full min-h-0">
                  <section className="grid min-h-0 gap-5 rounded-[24px] border border-slate-200/80 bg-white/80 p-4 shadow-sm xl:overflow-y-auto">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex size-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100">
                        <KeyRound className="size-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-950">供应商 Key</h3>
                        <p className="text-xs text-slate-500">Anthropic / OpenAI / DeepSeek / Volcano Ark</p>
                      </div>
                    </div>

                    <div className="grid min-h-0 gap-5">
                      <div className="grid min-h-0 gap-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100">
                            <KeyRound className="size-3.5" />
                          </span>
                          <div>
                            <h4 className="text-sm font-semibold text-slate-950">Anthropic</h4>
                            <p className="text-xs text-slate-500">Claude Code adapter / custom provider</p>
                          </div>
                        </div>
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
                      </div>

                      <div className="grid min-h-0 gap-3 border-t border-slate-200/70 pt-5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
                            <Server className="size-3.5" />
                          </span>
                          <div>
                            <h4 className="text-sm font-semibold text-slate-950">其他供应商</h4>
                            <p className="text-xs text-slate-500">OpenAI / DeepSeek / Volcano Ark</p>
                          </div>
                        </div>
                        <KeyField
                          label="OpenAI API Key"
                          value={form.openaiApiKey}
                          reveal={reveal.openaiApiKey}
                          onChange={(v) => setForm((f) => ({ ...f, openaiApiKey: v }))}
                          onToggleReveal={() =>
                            setReveal((r) => ({ ...r, openaiApiKey: !r.openaiApiKey }))
                          }
                        />
                        <KeyField
                          label="DeepSeek API Key"
                          value={form.deepseekApiKey}
                          reveal={reveal.deepseekApiKey}
                          onChange={(v) => setForm((f) => ({ ...f, deepseekApiKey: v }))}
                          onToggleReveal={() =>
                            setReveal((r) => ({ ...r, deepseekApiKey: !r.deepseekApiKey }))
                          }
                        />
                        <KeyField
                          label="Volcano Ark API Key"
                          value={form.arkApiKey}
                          reveal={reveal.arkApiKey}
                          onChange={(v) => setForm((f) => ({ ...f, arkApiKey: v }))}
                          onToggleReveal={() => setReveal((r) => ({ ...r, arkApiKey: !r.arkApiKey }))}
                        />
                        <div className="rounded-2xl border border-slate-200 bg-white/80 px-3 py-2 text-[11px] leading-4 text-slate-500">
                          留空会继续使用环境变量。当前页面会优先写入设置里的值，Agent 级别单独配置仍然优先级最高。
                        </div>
                      </div>
                    </div>
                  </section>
                </TabsContent>

                <TabsContent value="companion" className="mt-0 h-full min-h-0">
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

                <TabsContent value="publish" className="mt-0 h-full min-h-0">
                  <div className="rounded-[24px] border border-slate-200/80 bg-white/80 p-4 shadow-sm">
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
                  </div>
                </TabsContent>

                <TabsContent value="mcp" className="mt-0 h-full min-h-0">
                  <McpServersSettings
                    servers={mcpServers}
                    form={mcpForm}
                    riskAcknowledged={mcpRiskAcknowledged}
                    editingId={mcpEditingId}
                    loading={mcpLoading}
                    busy={mcpBusy}
                    error={mcpError}
                    onFormChange={handleMcpFormChange}
                    onRiskAcknowledgedChange={setMcpRiskAcknowledged}
                    onEdit={handleEditMcpServer}
                    onReset={handleResetMcpForm}
                    onSubmit={() => void handleSubmitMcpServer()}
                    onToggle={(server) => void handleToggleMcpServer(server)}
                    onDelete={(server) => void handleDeleteMcpServer(server)}
                    previewBusyId={mcpPreviewBusyId}
                    previewById={mcpPreviewById}
                    onPreview={(server) => void handlePreviewMcpServer(server)}
                    onStartOAuth={(server) => void handleStartBrowserOAuth(server)}
                    oauthBusyId={mcpOAuthBusyId}
                  />
                </TabsContent>
              </div>
            </div>
          </Tabs>
        )}

        <DialogFooter className="border-slate-200/80 bg-slate-50/80 px-6 py-4">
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

function McpServersSettings({
  servers,
  form,
  riskAcknowledged,
  editingId,
  loading,
  busy,
  error,
  onFormChange,
  onRiskAcknowledgedChange,
  onEdit,
  onReset,
  onSubmit,
  onToggle,
  onDelete,
  previewBusyId,
  previewById,
  onPreview,
  onStartOAuth,
  oauthBusyId,
}: {
  servers: McpServerRow[]
  form: McpServerForm
  riskAcknowledged: boolean
  editingId: string | null
  loading: boolean
  busy: boolean
  error: string | null
  onFormChange: (form: McpServerForm) => void
  onRiskAcknowledgedChange: (acknowledged: boolean) => void
  onEdit: (server: McpServerRow) => void
  onReset: () => void
  onSubmit: () => void
  onToggle: (server: McpServerRow) => void
  onDelete: (server: McpServerRow) => void
  previewBusyId: string | null
  previewById: Record<string, McpServerPreviewResult>
  onPreview: (server: McpServerRow) => void
  onStartOAuth: (server: McpServerRow) => void
  oauthBusyId: string | null
}) {
  const commandRisk = assessMcpFormCommandRisk(form)
  const requiresRiskAcknowledgement = isMcpCommandRiskAcknowledgementRequired(commandRisk)

  return (
    <div className="grid min-h-0 gap-4 xl:grid-cols-[minmax(28rem,1.08fr)_minmax(28rem,0.92fr)]">
      <section className="rounded-lg border bg-muted/30 p-3 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">外部 MCP server</h3>
          </div>
          <span className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {editingId ? '编辑' : '新增'}
          </span>
        </div>

        <div className="grid gap-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium">名称</label>
            <Input
              value={form.name}
              onChange={(event) => onFormChange({ ...form, name: event.target.value })}
              placeholder="filesystem"
              className="font-mono text-xs"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">
              命名空间只允许小写字母、数字和下划线，不能使用保留名 agenthub，工具会以 mcp__name__tool 暴露。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Transport
              <select
                value={form.transport}
                onChange={(event) =>
                  onFormChange({ ...form, transport: event.target.value as 'stdio' | 'sse' })
                }
                className="h-9 rounded-md border bg-background px-2 text-xs"
              >
                <option value="stdio">stdio</option>
                <option value="sse">sse</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              信任策略
              <select
                value={form.trust}
                onChange={(event) =>
                  onFormChange({ ...form, trust: event.target.value as 'always' | 'ask' })
                }
                className="h-9 rounded-md border bg-background px-2 text-xs"
              >
                <option value="ask">ask</option>
                <option value="always">always</option>
              </select>
            </label>
          </div>

          {form.transport === 'stdio' ? (
            <>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">Command</label>
                <Input
                  value={form.command}
                  onChange={(event) => onFormChange({ ...form, command: event.target.value })}
                  placeholder="npx"
                  className="font-mono text-xs"
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">Args</label>
                <Textarea
                  value={form.argsText}
                  onChange={(event) => onFormChange({ ...form, argsText: event.target.value })}
                  placeholder={'-y\n@modelcontextprotocol/server-filesystem\nE:\\\\workspace'}
                  className="min-h-20 font-mono text-xs"
                />
              </div>
              <KeyValueTextArea
                label="Env"
                value={form.envText}
                onChange={(value) => onFormChange({ ...form, envText: value })}
              />
            </>
          ) : (
            <>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">URL</label>
                <Input
                  value={form.url}
                  onChange={(event) => onFormChange({ ...form, url: event.target.value })}
                  placeholder="https://example.com/sse"
                  className="font-mono text-xs"
                />
              </div>
              <label className="grid gap-1.5 text-xs font-medium">
                Auth
                <select
                  value={form.authType}
                  onChange={(event) =>
                    onFormChange({
                      ...form,
                      authType: event.target.value as
                        | 'none'
                        | 'oauth_client_credentials'
                        | 'oauth_authorization_code',
                      headersText: event.target.value === 'none' ? form.headersText : '',
                    })
                  }
                  className="h-9 rounded-md border bg-background px-2 text-xs"
                >
                  <option value="none">static headers / none</option>
                  <option value="oauth_client_credentials">OAuth client credentials</option>
                  <option value="oauth_authorization_code">OAuth browser authorization</option>
                </select>
              </label>
              {form.authType === 'none' ? (
                <KeyValueTextArea
                  label="Headers"
                  value={form.headersText}
                  onChange={(value) => onFormChange({ ...form, headersText: value })}
                />
              ) : null}
              {form.authType === 'oauth_client_credentials' ? (
                <div className="grid gap-2 rounded-md border bg-background p-2">
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client ID</label>
                    <Input
                      value={form.oauthClientId}
                      onChange={(event) => onFormChange({ ...form, oauthClientId: event.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client Secret</label>
                    <Input
                      value={form.oauthClientSecret}
                      onChange={(event) => onFormChange({ ...form, oauthClientSecret: event.target.value })}
                      type="password"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Scope</label>
                    <Input
                      value={form.oauthScope}
                      onChange={(event) => onFormChange({ ...form, oauthScope: event.target.value })}
                      placeholder="read write"
                      className="font-mono text-xs"
                    />
                  </div>
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      支持静态 headers、OAuth client_credentials，以及浏览器 OAuth Authorization Code + PKCE。
                    </p>
                </div>
              ) : null}
              {form.authType === 'oauth_authorization_code' ? (
                <div className="grid gap-2 rounded-md border bg-background p-2">
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client ID</label>
                    <Input
                      value={form.oauthClientId}
                      onChange={(event) => onFormChange({ ...form, oauthClientId: event.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client Secret</label>
                    <Input
                      value={form.oauthClientSecret}
                      onChange={(event) => onFormChange({ ...form, oauthClientSecret: event.target.value })}
                      type="password"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Redirect URI</label>
                    <Input
                      value={form.oauthRedirectUri}
                      onChange={(event) => onFormChange({ ...form, oauthRedirectUri: event.target.value })}
                      placeholder="http://localhost:3000/api/mcp-servers/oauth/callback"
                      className="font-mono text-xs"
                    />
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      留空时会使用本地默认回调地址。token 会存到 MCP server 记录里，刷新由 SDK 自动处理。
                    </p>
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Scope</label>
                    <Input
                      value={form.oauthScope}
                      onChange={(event) => onFormChange({ ...form, oauthScope: event.target.value })}
                      placeholder="read write"
                      className="font-mono text-xs"
                    />
                  </div>
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    这是 browser / authorization_code flow：AgentHub 会把 PKCE verifier、token 与 discovery 状态存到
                    当前 MCP server 记录里，access token 过期后按 refresh token 自动续期。
                  </p>
                </div>
              ) : null}
            </>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) => onFormChange({ ...form, enabled: event.currentTarget.checked })}
              className="size-4 rounded border-input accent-primary"
            />
            启用
          </label>

          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
            外部 MCP server 在 AgentHub workspace 沙箱之外运行。只登记你信任的命令、URL 和密钥。
          </div>

          {requiresRiskAcknowledgement ? (
            <div
              className={
                commandRisk.level === 'high'
                  ? 'rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-4 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100'
                  : 'rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100'
              }
            >
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <AlertTriangle className="size-3.5" />
                {commandRisk.level === 'high' ? '高风险 MCP 命令' : '需要确认的 MCP 命令'}
              </div>
              <ul className="mb-2 list-disc space-y-0.5 pl-4">
                {commandRisk.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <label className="inline-flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={riskAcknowledged}
                  onChange={(event) => onRiskAcknowledgedChange(event.currentTarget.checked)}
                  className="mt-0.5 size-4 rounded border-input accent-primary"
                />
                <span>我确认这个 MCP server 会在 AgentHub 沙箱之外执行，并信任该命令。</span>
              </label>
            </div>
          ) : null}

          {error ? <div className="text-[11px] text-destructive">{error}</div> : null}

          <div className="flex justify-end gap-1.5">
            {editingId ? (
              <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={busy}>
                取消
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              onClick={onSubmit}
              disabled={busy || (requiresRiskAcknowledgement && !riskAcknowledged)}
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {editingId ? '保存 MCP server' : '添加 MCP server'}
            </Button>
          </div>
        </div>
      </section>

      <section className="space-y-2 xl:min-h-0 xl:overflow-y-auto xl:pl-1">
        {loading ? (
          <div className="flex h-16 items-center justify-center rounded-lg border">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        ) : servers.length === 0 ? (
          <div className="rounded-lg border px-3 py-6 text-center text-xs text-muted-foreground">
            还没有登记外部 MCP server。
          </div>
        ) : (
          servers.map((server) => {
            const preview = previewById[server.id]
            const previewBusy = previewBusyId === server.id
            return (
              <div key={server.id} className="rounded-lg border bg-background px-3 py-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{server.name}</span>
                      <code className="rounded bg-muted px-1 py-0.5 text-[10px]">{server.transport}</code>
                      <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                        {server.trust}
                      </span>
                      {!server.enabled ? (
                        <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                          disabled
                        </span>
                      ) : null}
                      {server.authType === 'oauth_authorization_code' ? (
                        <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                          {server.oauthTokens ? 'oauth ready' : 'oauth pending'}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      {server.transport === 'stdio'
                        ? [server.command, ...(server.args ?? [])].filter(Boolean).join(' ')
                        : server.url}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-shrink-0 sm:flex-wrap sm:justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="测试连接并列出工具"
                      onClick={() => onPreview(server)}
                      disabled={busy || !!previewBusyId}
                      className="w-full sm:w-auto"
                    >
                      {previewBusy ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="启用/禁用"
                      onClick={() => onToggle(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      <Power className="size-4" />
                    </Button>
                    {server.authType === 'oauth_authorization_code' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onStartOAuth(server)}
                        disabled={busy || oauthBusyId === server.id}
                        title="开始 browser OAuth"
                        className="w-full sm:w-auto"
                      >
                        {oauthBusyId === server.id ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                        授权
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      编辑
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="删除"
                      onClick={() => onDelete(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {preview ? <McpServerPreviewResultView preview={preview} /> : null}
              </div>
            )
          })
        )}
      </section>
    </div>
  )
}

function McpServerPreviewResultView({ preview }: { preview: McpServerPreviewResult }) {
  if (!preview.ok) {
    return (
      <div className="mt-2 rounded-md border border-destructive/30 bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive">
        {preview.error}
      </div>
    )
  }

  if (preview.tools.length === 0) {
    return (
      <div className="mt-2 rounded-md border px-2 py-1.5 text-[11px] text-muted-foreground">
        连接成功，但没有返回工具。
      </div>
    )
  }

  return (
    <div className="mt-2 rounded-md border bg-muted/30 px-2 py-1.5">
      <div className="mb-1 text-[11px] font-medium">工具预览 · {preview.tools.length}</div>
      <div className="space-y-1">
        {preview.tools.slice(0, 8).map((tool) => (
          <div key={tool.exportedName} className="min-w-0 text-[11px]">
            <code className="block truncate font-mono">{tool.exportedName}</code>
            {tool.description ? (
              <p className="truncate text-muted-foreground">{tool.description}</p>
            ) : null}
          </div>
        ))}
        {preview.tools.length > 8 ? (
          <div className="text-[11px] text-muted-foreground">
            还有 {preview.tools.length - 8} 个工具未展开。
          </div>
        ) : null}
      </div>
    </div>
  )
}

function KeyValueTextArea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-1.5">
      <label className="text-xs font-medium">{label}</label>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={'KEY=value\nTOKEN=${TOKEN_ENV}'}
        className="min-h-16 font-mono text-xs"
      />
      <p className="text-[11px] leading-4 text-muted-foreground">
        一行一个 key=value。可用 ${'{ENV_NAME}'} 引用环境变量，避免把密钥写入数据库。
      </p>
    </div>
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

function mcpFormToPayload(form: McpServerForm) {
  return {
    name: form.name.trim(),
    transport: form.transport,
    command: form.transport === 'stdio' ? form.command.trim() || null : null,
    args: form.transport === 'stdio' ? linesToArray(form.argsText) : null,
    env: form.transport === 'stdio' ? linesToRecord(form.envText) : null,
    url: form.transport === 'sse' ? form.url.trim() || null : null,
    headers: form.transport === 'sse' && form.authType === 'none' ? linesToRecord(form.headersText) : null,
    authType: form.transport === 'sse' ? form.authType : 'none',
    oauthClientId:
      form.transport === 'sse' && form.authType !== 'none'
        ? form.oauthClientId.trim() || null
        : null,
    oauthClientSecret:
      form.transport === 'sse' && form.authType !== 'none'
        ? form.oauthClientSecret.trim() || null
        : null,
    oauthScope:
      form.transport === 'sse' && form.authType !== 'none'
        ? form.oauthScope.trim() || null
        : null,
    oauthRedirectUri:
      form.transport === 'sse' && form.authType === 'oauth_authorization_code'
        ? form.oauthRedirectUri.trim() || null
        : null,
    trust: form.trust,
    enabled: form.enabled,
  }
}

function assessMcpFormCommandRisk(form: McpServerForm): McpCommandRisk {
  return assessMcpCommandRisk({
    transport: form.transport,
    command: form.command,
    args: linesToArray(form.argsText),
    url: form.url,
  })
}

function linesToArray(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function linesToRecord(value: string): Record<string, string> | null {
  const result: Record<string, string> = {}
  for (const rawLine of value.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    const index = line.indexOf('=')
    if (index <= 0) throw new Error(`Invalid key=value line: ${line}`)
    const key = line.slice(0, index).trim()
    const nextValue = line.slice(index + 1).trim()
    if (!key) throw new Error(`Invalid key=value line: ${line}`)
    result[key] = nextValue
  }
  return Object.keys(result).length > 0 ? result : null
}

function recordToLines(value: Record<string, string> | null): string {
  if (!value) return ''
  return Object.entries(value)
    .map(([key, item]) => `${key}=${item}`)
    .join('\n')
}
