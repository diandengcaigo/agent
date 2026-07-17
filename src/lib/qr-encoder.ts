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
export function encodeQR(text: string): number[][] {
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
export function drawQRCode(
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
