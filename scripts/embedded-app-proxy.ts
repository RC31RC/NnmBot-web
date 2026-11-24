import {
  createServer,
  request as httpRequest,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse
} from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { Duplex } from 'node:stream'
import type { Plugin, ViteDevServer } from 'vite'

interface EmbeddedAppProxyOptions {
  name: string
  port: number
  target: string
}

const BLOCKED_FRAME_HEADERS = [
  'content-security-policy',
  'content-security-policy-report-only',
  'x-frame-options'
]

export function createEmbeddedAppProxy(options: EmbeddedAppProxyOptions): Plugin {
  return {
    name: `nnm-embedded-app-proxy:${options.name}`,
    apply: 'serve',
    async configureServer(viteServer) {
      const target = new URL(options.target)
      const proxyServer = createServer((request, response) => {
        proxyHttpRequest(request, response, target)
      })

      proxyServer.on('upgrade', (request, socket, head) => {
        proxyWebSocket(request, socket, head, target)
      })

      await listen(proxyServer, options, viteServer)
      viteServer.httpServer?.once('close', () => proxyServer.close())
    }
  }
}

function proxyHttpRequest(request: IncomingMessage, response: ServerResponse, target: URL): void {
  const proxyRequest = selectRequest(target)({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port,
    method: request.method,
    path: request.url,
    headers: createTargetHeaders(request.headers, target)
  })

  proxyRequest.on('response', (proxyResponse) => {
    const headers = createResponseHeaders(proxyResponse.headers, request, target)
    const statusCode = proxyResponse.statusCode ?? 502

    if (proxyResponse.statusMessage) {
      response.writeHead(statusCode, proxyResponse.statusMessage, headers)
    } else {
      response.writeHead(statusCode, headers)
    }
    proxyResponse.pipe(response)
  })

  proxyRequest.on('error', (error) => {
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' })
    }
    response.end(`Embedded app proxy failed: ${error.message}`)
  })

  request.pipe(proxyRequest)
}

function proxyWebSocket(request: IncomingMessage, socket: Duplex, head: Buffer, target: URL): void {
  const proxyRequest = selectRequest(target)({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port,
    method: request.method,
    path: request.url,
    headers: createTargetHeaders(request.headers, target)
  })

  proxyRequest.on('upgrade', (proxyResponse, proxySocket, proxyHead) => {
    const statusCode = proxyResponse.statusCode ?? 101
    const statusMessage = proxyResponse.statusMessage ?? 'Switching Protocols'
    const responseHead = [`HTTP/1.1 ${statusCode} ${statusMessage}`]

    for (let index = 0; index < proxyResponse.rawHeaders.length; index += 2) {
      responseHead.push(
        `${proxyResponse.rawHeaders[index]}: ${proxyResponse.rawHeaders[index + 1]}`
      )
    }
    socket.write(`${responseHead.join('\r\n')}\r\n\r\n`)

    if (proxyHead.length > 0) socket.write(proxyHead)
    if (head.length > 0) proxySocket.write(head)

    proxySocket.on('error', () => socket.destroy())
    socket.on('error', () => proxySocket.destroy())
    proxySocket.pipe(socket).pipe(proxySocket)
  })

  proxyRequest.on('response', (proxyResponse) => {
    socket.end(
      `HTTP/1.1 ${proxyResponse.statusCode ?? 502} ${proxyResponse.statusMessage ?? 'Bad Gateway'}\r\n\r\n`
    )
  })
  proxyRequest.on('error', () => socket.destroy())
  proxyRequest.end()
}

function createTargetHeaders(headers: IncomingHttpHeaders, target: URL): IncomingHttpHeaders {
  const targetHeaders = { ...headers, host: target.host }

  if (targetHeaders.origin) targetHeaders.origin = target.origin
  if (targetHeaders.referer) targetHeaders.referer = `${target.origin}/`
  return targetHeaders
}

function createResponseHeaders(
  headers: IncomingHttpHeaders,
  request: IncomingMessage,
  target: URL
): IncomingHttpHeaders {
  const responseHeaders = { ...headers }

  // These headers are removed only by the local development proxy so the target UI can be framed.
  BLOCKED_FRAME_HEADERS.forEach((header) => delete responseHeaders[header])

  if (responseHeaders.location && request.headers.host) {
    responseHeaders.location = rewriteLocation(
      responseHeaders.location,
      target,
      request.headers.host
    )
  }

  if (responseHeaders['set-cookie']) {
    const cookies = Array.isArray(responseHeaders['set-cookie'])
      ? responseHeaders['set-cookie']
      : [responseHeaders['set-cookie']]
    responseHeaders['set-cookie'] = cookies.map((cookie) =>
      cookie.replace(/;\s*Domain=[^;]+/gi, '')
    )
  }

  return responseHeaders
}

function rewriteLocation(location: string, target: URL, proxyHost: string): string {
  try {
    const resolved = new URL(location, target)
    if (resolved.origin !== target.origin) return location
    return `http://${proxyHost}${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return location
  }
}

function selectRequest(target: URL): typeof httpRequest {
  return target.protocol === 'https:' ? httpsRequest : httpRequest
}

function listen(
  proxyServer: ReturnType<typeof createServer>,
  options: EmbeddedAppProxyOptions,
  viteServer: ViteDevServer
): Promise<void> {
  return new Promise((resolve, reject) => {
    const handleError = (error: Error) => reject(error)
    proxyServer.once('error', handleError)
    proxyServer.listen(options.port, '0.0.0.0', () => {
      proxyServer.off('error', handleError)
      proxyServer.on('error', (error) => {
        viteServer.config.logger.error(`[${options.name} proxy] ${error.message}`)
      })
      viteServer.config.logger.info(
        `  ${options.name} proxy: http://localhost:${options.port} -> ${options.target}`
      )
      resolve()
    })
  })
}
