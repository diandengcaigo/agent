import { createInterface } from 'node:readline'
import { Buffer } from 'node:buffer'
import net from 'node:net'
import tls from 'node:tls'

interface SmtpConnectionOptions {
  host: string
  port: number
  secure: boolean
  from: string
  username?: string | null
  password?: string | null
  heloHost?: string
  timeoutMs?: number
}

interface SmtpMessage {
  from: string
  to: string[]
  subject: string
  text: string
}

interface SmtpResponse {
  code: number
  lines: string[]
}

export async function sendSmtpMail(connection: SmtpConnectionOptions, message: SmtpMessage): Promise<void> {
  const socket = connection.secure
    ? tls.connect({
        host: connection.host,
        port: connection.port,
        servername: connection.host,
      })
    : net.connect({
        host: connection.host,
        port: connection.port,
      })

  socket.setTimeout(connection.timeoutMs ?? 10_000)
  const reader = createResponseReader(socket)
  await waitForConnect(socket, connection.secure)

  try {
    const greeting = await reader.waitForResponse()
    if (greeting.code !== 220) {
      throw new Error(`SMTP greeting failed: ${greeting.code} ${greeting.lines.join(' | ')}`)
    }

    const ehlo = await sendCommand(reader, socket, `EHLO ${connection.heloHost ?? 'localhost'}`, [250])

    if (connection.username && connection.password) {
      const authLine = lastResponseLine(ehlo)
      if (!authLine.includes('AUTH')) {
        throw new Error('SMTP server does not advertise AUTH')
      }
      await sendCommand(reader, socket, 'AUTH LOGIN', [334])
      await sendCommand(reader, socket, Buffer.from(connection.username, 'utf8').toString('base64'), [334])
      await sendCommand(reader, socket, Buffer.from(connection.password, 'utf8').toString('base64'), [235])
    }

    await sendCommand(reader, socket, `MAIL FROM:<${extractAddress(connection.from)}>` , [250, 251])
    for (const recipient of message.to) {
      await sendCommand(reader, socket, `RCPT TO:<${extractAddress(recipient)}>` , [250, 251])
    }

    await sendCommand(reader, socket, 'DATA', [354])
    socket.write(buildMessageData(message))
    const dataResponse = await reader.waitForResponse()
    if (dataResponse.code !== 250) {
      throw new Error(`SMTP DATA failed: ${dataResponse.code} ${dataResponse.lines.join(' | ')}`)
    }

    await sendCommand(reader, socket, 'QUIT', [221])
  } finally {
    reader.close()
    socket.end()
    socket.destroy()
  }
}

function createResponseReader(socket: net.Socket | tls.TLSSocket) {
  const buffered: SmtpResponse[] = []
  let fatalError: Error | null = null
  let pending: { resolve: (response: SmtpResponse) => void; reject: (error: Error) => void } | null = null
  let current: SmtpResponse | null = null

  const rl = createInterface({ input: socket, crlfDelay: Infinity })
  rl.on('line', (line) => {
    if (fatalError) return
    const match = line.match(/^(\d{3})([ -])(.*)$/)
    if (!match) return
    const code = Number(match[1])
    const separator = match[2]
    const text = match[3] ?? ''

    if (!current) {
      current = { code, lines: [text] }
    } else {
      current.lines.push(text)
    }

    if (separator !== ' ') return

    const finished = current
    current = null
    if (!finished) return
    if (pending) {
      pending.resolve(finished)
      pending = null
    } else {
      buffered.push(finished)
    }
  })

  const fail = (error: Error) => {
    if (fatalError) return
    fatalError = error
    pending?.reject(error)
    pending = null
    rl.close()
  }

  socket.on('error', fail)
  socket.on('timeout', () => fail(new Error('SMTP connection timed out')))
  socket.on('close', () => {
    if (!fatalError && pending) {
      fail(new Error('SMTP connection closed'))
    }
  })

  return {
    async waitForResponse(): Promise<SmtpResponse> {
      if (fatalError) throw fatalError
      const cached = buffered.shift()
      if (cached) return cached
      return await new Promise<SmtpResponse>((resolve, reject) => {
        pending = { resolve, reject }
      })
    },
    close() {
      rl.close()
    },
  }
}

async function sendCommand(
  reader: ReturnType<typeof createResponseReader>,
  socket: net.Socket | tls.TLSSocket,
  command: string,
  expectedCodes: number[],
): Promise<SmtpResponse> {
  socket.write(`${command}\r\n`)
  const response = await reader.waitForResponse()
  if (!expectedCodes.includes(response.code)) {
    throw new Error(`SMTP command failed: ${command} -> ${response.code} ${response.lines.join(' | ')}`)
  }
  return response
}

async function waitForConnect(socket: net.Socket | tls.TLSSocket, secure: boolean): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const onConnect = () => {
      cleanup()
      resolve()
    }
    const onError = (error: Error) => {
      cleanup()
      reject(error)
    }
    const cleanup = () => {
      socket.off(secure ? 'secureConnect' : 'connect', onConnect)
      socket.off('error', onError)
    }

    socket.once(secure ? 'secureConnect' : 'connect', onConnect)
    socket.once('error', onError)
  })
}

function buildMessageData(message: SmtpMessage): string {
  const body = message.text.replace(/^\./gm, '..')
  const headers = [
    `From: ${message.from}`,
    `To: ${message.to.join(', ')}`,
    `Subject: ${encodeMimeHeader(message.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
    '',
  ]
  return `${headers.join('\r\n')}\r\n.\r\n`
}

function encodeMimeHeader(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`
}

function extractAddress(value: string): string {
  const angle = value.match(/<([^>]+)>/)
  return (angle?.[1] ?? value).trim()
}

function lastResponseLine(response: SmtpResponse): string {
  return response.lines[response.lines.length - 1] ?? ''
}
