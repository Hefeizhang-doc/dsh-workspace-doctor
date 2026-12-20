import os from 'node:os'
import path from 'node:path'
import { DoctorError, DoctorService } from './lib/doctor.js'

const ROUTE_PATH = '/workspace-doctor/api'
const MAX_BODY_BYTES = 64 * 1024

export const name = 'dsh-workspace-doctor'
export const inject = ['webServer', 'workspaceRegistry']

function sendJson(response, status, value, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
    ...extraHeaders,
  })
  response.end(body)
}

class BodyError extends Error {
  constructor(code, message, status) {
    super(message)
    this.code = code
    this.status = status
  }
}

async function readJsonBody(request) {
  const chunks = []
  let total = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > MAX_BODY_BYTES) {
      throw new BodyError('body-too-large', '请求内容过大', 413)
    }
    chunks.push(buffer)
  }
  if (total === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object')
    }
    return parsed
  } catch {
    throw new BodyError('bad-json', '请求内容不是有效的 JSON 对象', 400)
  }
}

export function apply(ctx) {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const dataDir = path.join(dshHome, 'workspace-doctor')
  const logger = {
    warn: (...args) => {
      try {
        ctx.logger?.warn?.(...args)
      } catch {
        console.warn(...args)
      }
    },
  }
  const service = new DoctorService({
    registry: ctx.workspaceRegistry,
    dataDir,
    logger,
  })
  ctx.inject(['agents', 'workingDirectory'], (scoped) => {
    service.setRuntime({ agents: scoped.agents, workingDirectory: scoped.workingDirectory })
    scoped.effect(() => () => service.setRuntime(null), 'workspace-doctor: session directory runtime')
  })

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    handler: async (request, response, peer) => {
      if (request.method !== 'POST') {
        sendJson(response, 405, { ok: false, code: 'method-not-allowed', error: '仅支持 POST' }, { allow: 'POST' })
        return
      }
      if (peer?.principal?.kind !== 'owner') {
        sendJson(response, 403, { ok: false, code: 'owner-required', error: '仅本机 DSH 所有者可以操作工作区体检' })
        return
      }
      try {
        const body = await readJsonBody(request)
        let data
        switch (body.op) {
          case 'scan':
            data = await service.getOrScan({ force: body.force === true })
            break
          case 'preview-relink':
            data = await service.previewRelink(body.workspaceId, body.newPath)
            break
          case 'set-settings':
            data = await service.updateSettings({ scanInterval: body.scanInterval })
            break
          case 'relink':
            data = await service.relinkWorkspace(body.workspaceId, body.newPath)
            break
          case 'remove':
            data = await service.removeWorkspace(body.workspaceId)
            break
          default:
            throw new DoctorError('unknown-operation', `不支持的操作：${String(body.op)}`, 400)
        }
        sendJson(response, 200, { ok: true, data })
      } catch (error) {
        if (error instanceof DoctorError) {
          sendJson(response, error.status, {
            ok: false,
            code: error.code,
            error: error.message,
            ...(error.details === undefined ? {} : { details: error.details }),
          })
          return
        }
        if (error instanceof BodyError) {
          sendJson(response, error.status, { ok: false, code: error.code, error: error.message })
          return
        }
        logger.warn('[workspace-doctor] request failed:', error)
        sendJson(response, 500, {
          ok: false,
          code: 'internal-error',
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },
  }), 'workspace-doctor: HTTP API')
}
