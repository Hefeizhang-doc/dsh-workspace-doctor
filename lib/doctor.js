import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { normalizePathKey, scanRecycleBin } from './recycle.js'
import { matchDirectoryName, setSimilarity } from './similarity.js'
import { StateStore } from './state-store.js'

const RECYCLE_CACHE_MS = 10_000
const LAST_SEEN_WRITE_INTERVAL_MS = 60_000
const MAX_PARENT_ENTRIES = 300
const MAX_TOP_NAMES = 80
const DEFAULT_SCAN_INTERVAL = Object.freeze({ value: 1, unit: 'days' })
const SCAN_INTERVAL_UNITS = new Set(['hours', 'days', 'months'])
const RECREATED_EMPTY_GRACE_MS = 60_000
const execFileAsync = promisify(execFile)

export class DoctorError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [status]
   * @param {unknown} [details]
   */
  constructor(code, message, status = 400, details = undefined) {
    super(message)
    this.name = 'DoctorError'
    this.code = code
    this.status = status
    this.details = details
  }
}

function stripNamespace(value) {
  return String(value).replace(/^\\\\\?\\/, '')
}

async function inspectDirectory(target) {
  try {
    const stat = await fs.stat(target, { bigint: true })
    if (!stat.isDirectory()) return { exists: false, stat: null, code: 'ENOTDIR' }
    return { exists: true, stat, code: null }
  } catch (error) {
    return { exists: false, stat: null, code: error?.code ?? 'ERR' }
  }
}

async function isDirectoryEmpty(target) {
  try {
    const entries = await fs.readdir(target)
    return entries.length === 0
  } catch {
    return false
  }
}

function identityKey(stat) {
  return `${stat.dev}:${stat.ino}`
}

function toMillis(nanoseconds) {
  if (typeof nanoseconds === 'bigint') return Number(nanoseconds / 1000000n)
  return Number(nanoseconds ?? 0)
}

function finiteTime(value) {
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : NaN
}

function creationProximity(createdAt, birthtimeMs) {
  const ref = finiteTime(createdAt)
  if (!Number.isFinite(ref) || !Number.isFinite(birthtimeMs) || birthtimeMs <= 0) {
    return { kind: 'none', deltaMs: null }
  }
  const deltaMs = Math.abs(birthtimeMs - ref)
  if (deltaMs <= 2 * 60 * 1000) return { kind: 'strong', deltaMs }
  if (deltaMs <= 15 * 60 * 1000) return { kind: 'near', deltaMs }
  return { kind: 'none', deltaMs }
}

function normalizeScanInterval(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new DoctorError('invalid-scan-interval', '扫描间隔格式无效', 400)
  }
  const value = input.value
  const unit = input.unit
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 9999) {
    throw new DoctorError('invalid-scan-interval', '扫描间隔必须是 1–9999 的整数', 400)
  }
  if (typeof unit !== 'string' || !SCAN_INTERVAL_UNITS.has(unit)) {
    throw new DoctorError('invalid-scan-unit', '扫描间隔单位只能是小时、天或月', 400)
  }
  return { value, unit }
}

function addScanInterval(fromMs, interval) {
  if (interval.unit === 'hours') return fromMs + interval.value * 60 * 60 * 1000
  if (interval.unit === 'days') return fromMs + interval.value * 24 * 60 * 60 * 1000
  // Calendar months: Jan 31 + 1 month becomes the last day of February.
  const date = new Date(fromMs)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + interval.value)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return date.getTime()
}

function fingerprintEntryName(name) {
  return createHash('sha256').update(name, 'utf8').digest('base64url').slice(0, 16)
}

async function readTopHashes(directory) {
  try {
    const entries = await fs.readdir(directory, { withFileTypes: true })
    return entries
      .map(entry => fingerprintEntryName(entry.name))
      .sort((left, right) => left.localeCompare(right))
      .slice(0, MAX_TOP_NAMES)
  } catch {
    return []
  }
}

/**
 * Host-side workspace diagnosis and repair operations. All mutations use the
 * DSH workspace registry API; the only filesystem mutation is creating or
 * removing the compatibility directory link needed to validate and keep old
 * session headers usable after a folder move.
 */
export class DoctorService {
  /**
   * @param {{
   *   registry: any,
   *   dataDir: string,
   *   platform?: NodeJS.Platform,
   *   recycleScanner?: () => Promise<any[]>,
   *   clock?: () => number,
   *   logger?: { warn?: (...args: unknown[]) => void, info?: (...args: unknown[]) => void },
   * }} options
   */
  constructor({
    registry,
    dataDir,
    platform = process.platform,
    recycleScanner = scanRecycleBin,
    clock = () => Date.now(),
    logger = console,
  }) {
    this.registry = registry
    this.dataDir = dataDir
    this.platform = platform
    this.recycleScanner = recycleScanner
    this.clock = clock
    this.logger = logger
    this.stateStore = new StateStore(dataDir, logger)
    this.state = null
    this.loading = null
    this.recycleCache = { at: 0, records: [] }
    this.mutationTail = Promise.resolve()
    this.agents = null
    this.workingDirectory = null
    this.scanCache = undefined
    this.scanCacheLoaded = false
    this.settings = null
    this.settingsLoaded = false
  }

  /**
   * Resolve a workspace's main directory across both registry shapes:
   * DSH 0.3 stored `path` on the Workspace entity, while DSH 0.4 keeps it in
   * the workspace's default environment.
   */
  workspacePath(workspace) {
    const environments = this.registry?.environments
    if (workspace && typeof workspace.defaultEnvironmentId === 'string'
      && environments && typeof environments.mainDirectory === 'function') {
      return environments.mainDirectory(workspace.defaultEnvironmentId)
    }
    if (workspace && typeof workspace.path === 'string' && workspace.path.length > 0) return workspace.path
    throw new DoctorError('workspace-path-unavailable', '当前 DSH 版本的工作区对象没有可用的目录信息', 500,
      { workspaceId: workspace?.id === undefined ? null : String(workspace.id) })
  }

  /**
   * Move a workspace's main directory in place. DSH 0.4 owns directories in
   * the default environment, so update its resources (keeping any additional
   * directories) and update the title separately. DSH 0.3 keeps both fields on
   * the workspace record and updates them in one mutate call.
   */
  async updateWorkspaceLocation(workspace, newCanonical, nextTitle) {
    const environments = this.registry?.environments
    if (workspace && typeof workspace.defaultEnvironmentId === 'string'
      && environments && typeof environments.get === 'function' && typeof environments.setResources === 'function') {
      const environment = environments.get(workspace.defaultEnvironmentId)
      if (!environment || !Array.isArray(environment.resources) || environment.resources.length === 0) {
        throw new DoctorError('inplace-unsupported', '当前 DSH 版本的工作区环境没有可更新的目录', 500,
          { workspaceId: String(workspace.id) })
      }
      const newKey = normalizePathKey(newCanonical, this.platform)
      if (environment.resources.slice(1).some(resource => resource && resource.kind === 'dir'
        && normalizePathKey(resource.path, this.platform) === newKey)) {
        throw new DoctorError('target-duplicate-resource', '新位置已经登记在该工作区的其他目录中，无法重复设为起始目录', 409,
          { path: newCanonical })
      }
      const previousResources = environment.resources.map(resource => ({ ...resource }))
      const resources = environment.resources.map(resource => ({ ...resource }))
      resources[0] = { kind: 'dir', path: newCanonical }
      await environments.setResources(workspace.defaultEnvironmentId, resources)
      if (nextTitle !== workspace.title && typeof workspace.setTitle === 'function') {
        try {
          await workspace.setTitle(nextTitle)
        } catch (error) {
          try {
            await environments.setResources(workspace.defaultEnvironmentId, previousResources)
          } catch (rollbackError) {
            this.logger.warn?.(`[workspace-doctor] failed to restore environment resources after title update failure: ${String(rollbackError)}`)
          }
          throw error
        }
      }
      return
    }
    if (typeof workspace?.mutate === 'function') {
      await workspace.mutate(record => ({ ...record, path: newCanonical, title: nextTitle }))
      return
    }
    throw new DoctorError('inplace-unsupported', '当前 DSH 版本的工作区对象不支持原地路径更新，未修改任何登记', 500,
      { workspaceId: workspace?.id === undefined ? null : String(workspace.id) })
  }

  usesEnvironmentRegistry() {
    const environments = this.registry?.environments
    return Boolean(environments
      && typeof environments.mainDirectory === 'function'
      && typeof environments.setResources === 'function')
  }

  setRuntime(runtime) {
    this.agents = runtime?.agents ?? null
    this.workingDirectory = runtime?.workingDirectory ?? null
  }

  async ensureLoaded() {
    if (this.state !== null) return
    if (this.loading === null) {
      this.loading = this.stateStore.load().then((state) => {
        this.state = state
        return state
      })
    }
    await this.loading
  }

  async persist() {
    if (this.state === null) return
    try {
      await this.stateStore.save(this.state)
    } catch (error) {
      this.logger.warn?.(`[workspace-doctor] failed to persist local state: ${String(error)}`)
    }
  }

  async loadScanCache() {
    if (this.scanCacheLoaded) return this.scanCache
    this.scanCacheLoaded = true
    try {
      const parsed = JSON.parse(await fs.readFile(path.join(this.dataDir, 'last-scan.json'), 'utf8'))
      if (parsed && typeof parsed === 'object' && typeof parsed.scannedAt === 'string'
        && Array.isArray(parsed.workspaces) && parsed.summary && typeof parsed.summary === 'object') {
        this.scanCache = parsed
      }
    } catch {
      this.scanCache = undefined
    }
    return this.scanCache
  }

  async saveScanCache(result) {
    this.scanCache = result
    try {
      await fs.mkdir(this.dataDir, { recursive: true })
      const file = path.join(this.dataDir, 'last-scan.json')
      const temporary = `${file}.tmp-${process.pid}-${Date.now()}`
      await fs.writeFile(temporary, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
      await fs.rename(temporary, file)
    } catch (error) {
      this.logger.warn?.(`[workspace-doctor] failed to persist last scan cache: ${String(error)}`)
    }
  }

  async loadSettings() {
    if (this.settingsLoaded && this.settings !== null) return this.settings
    this.settingsLoaded = true
    let interval = { ...DEFAULT_SCAN_INTERVAL }
    try {
      const parsed = JSON.parse(await fs.readFile(path.join(this.dataDir, 'settings.json'), 'utf8'))
      if (parsed && typeof parsed === 'object') {
        try {
          interval = normalizeScanInterval(parsed.scanInterval)
        } catch {
          interval = { ...DEFAULT_SCAN_INTERVAL }
        }
      }
    } catch {
      // Missing or unreadable settings fall back to the daily default.
    }
    this.settings = { scanInterval: interval }
    return this.settings
  }

  async updateSettings(input) {
    await this.loadSettings()
    const scanInterval = normalizeScanInterval(input?.scanInterval ?? input)
    this.settings = { scanInterval }
    try {
      await fs.mkdir(this.dataDir, { recursive: true })
      const file = path.join(this.dataDir, 'settings.json')
      const temporary = `${file}.tmp-${process.pid}-${Date.now()}`
      await fs.writeFile(temporary, `${JSON.stringify({ version: 1, scanInterval }, null, 2)}\n`, 'utf8')
      await fs.rename(temporary, file)
    } catch (error) {
      this.logger.warn?.(`[workspace-doctor] failed to persist settings: ${String(error)}`)
      throw new DoctorError('settings-save-failed', `无法保存扫描频率设置：${String(error)}`, 500)
    }
    const cached = await this.loadScanCache()
    if (cached !== undefined) {
      const scannedMs = finiteTime(cached.scannedAt)
      if (Number.isFinite(scannedMs)) {
        await this.saveScanCache({
          ...cached,
          scanInterval: { ...scanInterval },
          nextAutoScanAt: new Date(addScanInterval(scannedMs, scanInterval)).toISOString(),
        })
      }
    }
    return { scanInterval: { ...scanInterval } }
  }

  async getOrScan({ force = false } = {}) {
    await this.ensureLoaded()
    const settings = await this.loadSettings()
    const scanInterval = { ...settings.scanInterval }
    const now = this.clock()
    const cached = await this.loadScanCache()
    if (!force && cached !== undefined) {
      const scannedMs = finiteTime(cached.scannedAt)
      if (Number.isFinite(scannedMs)) {
        const nextMs = addScanInterval(scannedMs, scanInterval)
        const age = now - scannedMs
        if (age >= 0 && now < nextMs) {
          return {
            ...cached,
            cached: true,
            scanInterval,
            nextAutoScanAt: new Date(nextMs).toISOString(),
          }
        }
      }
    }
    const result = await this.scan()
    const scannedMs = finiteTime(result.scannedAt)
    const stored = {
      ...result,
      cached: false,
      scanInterval,
      nextAutoScanAt: new Date(addScanInterval(scannedMs, scanInterval)).toISOString(),
    }
    await this.saveScanCache(stored)
    return stored
  }

  async getRecycleRecords() {
    const now = this.clock()
    if (now - this.recycleCache.at < RECYCLE_CACHE_MS) return this.recycleCache.records
    try {
      const drives = new Set()
      if (this.platform === 'win32') {
        const systemDrive = process.env.SystemDrive
        if (typeof systemDrive === 'string' && /^[A-Za-z]:$/.test(systemDrive)) drives.add(systemDrive[0].toUpperCase())
        for (const workspace of this.registry.list()) {
          const match = /^([A-Za-z]):[\\/]/.exec(this.workspacePath(workspace))
          if (match) drives.add(match[1].toUpperCase())
        }
      }
      const records = await this.recycleScanner({ platform: this.platform, drives: [...drives].sort() })
      this.recycleCache = { at: now, records: Array.isArray(records) ? records : [] }
    } catch (error) {
      this.logger.warn?.(`[workspace-doctor] recycle-bin scan failed: ${String(error)}`)
      this.recycleCache = { at: now, records: [] }
    }
    return this.recycleCache.records
  }

  async captureSnapshot(workspace, stat, now, previous) {
    const identity = identityKey(stat)
    const id = String(workspace.id)
    const workspacePath = this.workspacePath(workspace)
    if (previous && previous.path === workspacePath && previous.identity === identity) {
      previous.title = workspace.title
      previous.sessionCount = workspace.sessionIds.length
      const lastSeen = finiteTime(previous.lastSeenAt)
      if (!Number.isFinite(lastSeen) || now - lastSeen >= LAST_SEEN_WRITE_INTERVAL_MS) {
        previous.lastSeenAt = new Date(now).toISOString()
      }
      return previous
    }
    const topHashes = await readTopHashes(workspacePath)
    const snapshot = {
      path: workspacePath,
      identity,
      dev: String(stat.dev),
      ino: String(stat.ino),
      birthtimeMs: toMillis(stat.birthtimeNs),
      mtimeMs: toMillis(stat.mtimeNs),
      topHashes,
      title: workspace.title,
      sessionCount: workspace.sessionIds.length,
      lastSeenAt: new Date(now).toISOString(),
    }
    this.state.snapshots[id] = snapshot
    return snapshot
  }

  /**
   * Inspect every DSH workspace without mutating the registry or moving files.
   */
  async scan() {
    await this.ensureLoaded()
    const now = this.clock()
    const nowIso = new Date(now).toISOString()
    const before = JSON.stringify(this.state)
    const workspaces = this.registry.list()
    const observed = []

    for (const workspace of workspaces) {
      const id = String(workspace.id)
      const workspacePath = this.workspacePath(workspace)
      const info = await inspectDirectory(workspacePath)
      const previousSnapshot = this.state.snapshots[id]
      const createdMs = finiteTime(workspace.createdAt)
      const birthtimeMs = info.exists ? toMillis(info.stat.birthtimeNs) : NaN
      // A workspace folder that disappears is recreated empty by DSH when a
      // new session starts in it. Treat such a late-created empty shell as a
      // relocation candidate instead of overwriting the healthy snapshot.
      const recreatedEmpty = info.exists
        && Number.isFinite(createdMs)
        && Number.isFinite(birthtimeMs)
        && birthtimeMs > createdMs + RECREATED_EMPTY_GRACE_MS
        && await isDirectoryEmpty(workspacePath)
      let snapshot = previousSnapshot
      if (info.exists && !recreatedEmpty) {
        snapshot = await this.captureSnapshot(workspace, info.stat, now, snapshot)
      }
      observed.push({ workspace, path: workspacePath, info, snapshot, previousSnapshot, recreatedEmpty })
    }

    const activeIds = new Set(workspaces.map(workspace => String(workspace.id)))
    for (const id of Object.keys(this.state.snapshots)) {
      if (!activeIds.has(id)) delete this.state.snapshots[id]
    }

    const identityToObserved = new Map()
    const pathToObserved = new Map()
    for (const entry of observed) {
      if (!entry.info.exists) continue
      const identity = identityKey(entry.info.stat)
      if (!identityToObserved.has(identity)) identityToObserved.set(identity, entry)
      pathToObserved.set(normalizePathKey(entry.path, this.platform), entry)
      try {
        entry.realPath = stripNamespace(await fs.realpath(entry.path))
        pathToObserved.set(normalizePathKey(entry.realPath, this.platform), entry)
      } catch {
        entry.realPath = entry.path
      }
    }

    const recycleRecords = await this.getRecycleRecords()
    const recycleByKey = new Map()
    for (const record of recycleRecords) {
      if (!record || typeof record.key !== 'string') continue
      const list = recycleByKey.get(record.key)
      if (list === undefined) recycleByKey.set(record.key, [record])
      else list.push(record)
    }

    const parentEntriesCache = new Map()
    const readParent = async (directory) => {
      const key = `${this.platform === 'win32' ? directory.toLowerCase() : directory}`
      if (parentEntriesCache.has(key)) return parentEntriesCache.get(key)
      let entries = []
      try {
        const dirents = await fs.readdir(directory, { withFileTypes: true })
        entries = dirents
          .filter(entry => entry.isDirectory() && !entry.isSymbolicLink())
          .map(entry => entry.name)
          .filter(name => !name.startsWith('.') && !name.startsWith('$')
            && name !== 'node_modules' && name !== 'System Volume Information')
          .slice(0, MAX_PARENT_ENTRIES)
      } catch {
        entries = []
      }
      parentEntriesCache.set(key, entries)
      return entries
    }

    const buildCandidate = async (workspace, oldSnapshot, candidatePath, existingEntry) => {
      let info = existingEntry?.info
      if (!info || !info.exists) info = await inspectDirectory(candidatePath)
      if (!info.exists || !info.stat) return null
      const stat = info.stat
      const workspacePath = this.workspacePath(workspace)
      const identity = identityKey(stat)
      const sameIdentity = Boolean(oldSnapshot?.identity && oldSnapshot.identity === identity)
      const nameMatch = matchDirectoryName(path.basename(workspacePath), path.basename(candidatePath))
      const birthtimeMs = toMillis(stat.birthtimeNs)
      const mtimeMs = toMillis(stat.mtimeNs)
      const creation = creationProximity(workspace.createdAt, birthtimeMs)
      let fingerprint = null
      if (Array.isArray(oldSnapshot?.topHashes) && oldSnapshot.topHashes.length > 0) {
        const candidateHashes = Array.isArray(existingEntry?.snapshot?.topHashes) && existingEntry.snapshot.topHashes.length > 0
          ? existingEntry.snapshot.topHashes
          : await readTopHashes(candidatePath)
        fingerprint = setSimilarity(oldSnapshot.topHashes, candidateHashes)
      }

      let timePoints = 0
      if (!sameIdentity) {
        const refs = [
          finiteTime(workspace.createdAt),
          finiteTime(workspace.updatedAt),
          finiteTime(oldSnapshot?.lastSeenAt),
        ].filter(Number.isFinite)
        for (const ref of refs) {
          if (Math.abs(mtimeMs - ref) <= 2 * 86400000) timePoints = Math.max(timePoints, 8)
        }
      }

      const reasons = []
      let score = 0
      if (sameIdentity) {
        score = 100
        reasons.push('same-identity')
      } else {
        if (nameMatch.score > 0) {
          score += nameMatch.score * 45
          if (nameMatch.kind === 'copy-rename') reasons.push('name-renamed-copy')
          else if (nameMatch.kind === 'case') reasons.push('name-letter-case')
          else if (nameMatch.kind === 'prefix') reasons.push('name-prefix')
          else if (nameMatch.kind === 'fuzzy') reasons.push('name-similar')
        }
        if (fingerprint !== null) {
          score += fingerprint * 35
          if (fingerprint >= 0.6) reasons.push('content-similar')
        }
        if (creation.kind === 'strong') {
          score += 55
          reasons.push('creation-time-match')
        } else if (creation.kind === 'near') {
          score += 18
          reasons.push('creation-time-near')
        }
        if (timePoints > 0) {
          score += timePoints
          reasons.push('recently-changed')
        }
      }
      const roundedScore = Math.round(score)
      score = Math.min(100, roundedScore)
      const creationPoints = creation.kind === 'strong' ? 55 : creation.kind === 'near' ? 18 : 0
      const nonCreationScore = Math.max(0, Math.min(100, roundedScore - creationPoints))
      const existing = existingEntry ?? pathToObserved.get(normalizePathKey(candidatePath, this.platform))
      let automatic = false
      if (sameIdentity) {
        automatic = true
      } else if (existing !== undefined) {
        // A directory already registered as a separate workspace is only a
        // relocation candidate with content evidence, not a name-only guess.
        if (fingerprint !== null && fingerprint >= 0.7 && nameMatch.score >= 0.55 && score >= 65) automatic = true
        else if (fingerprint !== null && fingerprint >= 0.85 && score >= 60) automatic = true
        else if (creation.kind === 'strong') automatic = true
      } else if (nameMatch.kind === 'copy-rename'
        || (nameMatch.kind === 'prefix' && nameMatch.score >= 0.68)
        || score >= 44) {
        automatic = true
      }
      return {
        path: existing?.realPath ?? candidatePath,
        rawPath: candidatePath,
        existingWorkspaceId: existing ? String(existing.workspace.id) : null,
        existingWorkspaceTitle: existing ? existing.workspace.title : null,
        confidence: sameIdentity || score >= 68 ? 'high' : 'medium',
        reasons,
        score,
        sameIdentity,
        automatic,
        creationKind: creation.kind,
        creationDeltaMs: creation.deltaMs,
        nonCreationScore,
        nameKind: nameMatch.kind,
        nameScore: nameMatch.score,
        fingerprint,
        ambiguous: false,
      }
    }

    const candidatesFor = async (entry, oldSnapshot) => {
      const workspace = entry.workspace
      const workspacePath = entry.path
      const collected = new Map()
      let visitedIdentity = false
      const addCandidatePath = async (candidatePath, existingEntry) => {
        const key = normalizePathKey(candidatePath, this.platform)
        if (key === normalizePathKey(workspacePath, this.platform)) return
        if (!collected.has(key)) collected.set(key, { path: candidatePath, existingEntry })
      }

      if (oldSnapshot?.identity) {
        const matched = identityToObserved.get(oldSnapshot.identity)
        if (matched !== undefined && String(matched.workspace.id) !== String(workspace.id)) {
          await addCandidatePath(matched.realPath, matched)
          visitedIdentity = true
        }
      }

      const parent = path.dirname(workspacePath)
      const siblingNames = await readParent(parent)
      for (const name of siblingNames) {
        if (name === path.basename(workspacePath)) continue
        await addCandidatePath(path.join(parent, name), undefined)
      }

      if (!visitedIdentity) {
        for (const other of observed) {
          if (!other.info.exists || String(other.workspace.id) === String(workspace.id)) continue
          const otherName = path.basename(other.path)
          const nameMatch = matchDirectoryName(path.basename(workspacePath), otherName)
          const otherCreation = creationProximity(workspace.createdAt, toMillis(other.info.stat.birthtimeNs))
          if (oldSnapshot?.identity && identityKey(other.info.stat) === oldSnapshot.identity) {
            await addCandidatePath(other.realPath ?? other.path, other)
          } else if (nameMatch.kind === 'copy-rename' || nameMatch.kind === 'case'
            || nameMatch.kind === 'prefix' || nameMatch.score >= 0.58
            || otherCreation.kind !== 'none') {
            await addCandidatePath(other.realPath ?? other.path, other)
          }
        }
      }

      const candidates = []
      for (const candidate of collected.values()) {
        const built = await buildCandidate(workspace, oldSnapshot, candidate.path, candidate.existingEntry)
        if (built !== null) candidates.push(built)
      }
      // A creation-time signature is strong only when it is unique. Two
      // folders created in the same time window must stay manual hints.
      const strongCreation = candidates.filter(candidate => candidate.creationKind === 'strong' && !candidate.sameIdentity)
      if (strongCreation.length > 1) {
        for (const candidate of strongCreation) {
          candidate.ambiguous = true
          candidate.creationKind = 'ambiguous'
          candidate.reasons = candidate.reasons.filter(reason => reason !== 'creation-time-match')
          candidate.reasons.push('creation-time-ambiguous')
          candidate.score = candidate.nonCreationScore
          candidate.confidence = candidate.score >= 68 ? 'high' : 'medium'
          if (candidate.existingWorkspaceId !== null) {
            candidate.automatic = candidate.fingerprint !== null
              && ((candidate.fingerprint >= 0.7 && candidate.nameScore >= 0.55 && candidate.score >= 65)
                || (candidate.fingerprint >= 0.85 && candidate.score >= 60))
          } else {
            candidate.automatic = candidate.nameKind === 'copy-rename'
              || (candidate.nameKind === 'prefix' && candidate.nameScore >= 0.68)
              || candidate.score >= 44
          }
        }
      }
      candidates.sort((left, right) => Number(right.automatic) - Number(left.automatic)
        || Number(right.sameIdentity) - Number(left.sameIdentity)
        || right.score - left.score)
      return candidates
    }

    const items = []
    const summary = { total: workspaces.length, healthy: 0, changed: 0, recycled: 0, missing: 0, issues: 0 }
    for (const entry of observed) {
      const workspace = entry.workspace
      const id = String(workspace.id)
      const pathKey = normalizePathKey(entry.path, this.platform)
      const bridges = this.state.bridges.filter(bridge => bridge
        && (bridge.workspaceId === id || normalizePathKey(bridge.newPath, this.platform) === pathKey))
      const latestBridge = bridges.length > 0 ? bridges[bridges.length - 1] : null
      const base = {
        workspaceId: id,
        title: workspace.title,
        path: entry.path,
        sessionCount: workspace.sessionIds.length,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
        bridge: latestBridge ? {
          oldPath: latestBridge.oldPath,
          newPath: latestBridge.newPath,
          createdAt: latestBridge.createdAt,
          hidden: latestBridge.hidden === true,
        } : null,
      }
      if (entry.info.exists && !entry.recreatedEmpty) {
        summary.healthy += 1
        items.push({ ...base, status: 'ok', pathExists: true, target: null, hints: [], recycled: null, recycleHistoryCount: 0 })
        continue
      }

      const candidates = await candidatesFor(entry, entry.previousSnapshot ?? entry.snapshot)
      const recycleEntries = entry.info.exists ? [] : recycleByKey.get(pathKey) ?? []
      const createdMs = finiteTime(workspace.createdAt)
      const lastSeenMs = finiteTime(entry.snapshot?.lastSeenAt)
      const validRecycle = recycleEntries
        .filter((record) => {
          if (record.dataKind === 'missing' || !record.deletedAt) return false
          const deletedMs = finiteTime(record.deletedAt)
          if (!Number.isFinite(deletedMs)) return false
          if (Number.isFinite(lastSeenMs) && deletedMs < lastSeenMs - 5000) return false
          if (Number.isFinite(createdMs) && deletedMs < createdMs - 300000) return false
          return true
        })
        .sort((left, right) => finiteTime(right.deletedAt) - finiteTime(left.deletedAt))[0]

      // Exact file identity beats every heuristic. A confirmed recycle-bin
      // payload beats name/content guesses; otherwise the best scored candidate
      // can be offered as an automatic relocation.
      const identityTarget = candidates.find(candidate => candidate.sameIdentity) ?? null
      const targetCandidate = identityTarget
        ?? (validRecycle === undefined ? candidates.find(candidate => candidate.automatic) ?? null : null)
      if (targetCandidate !== null) {
        summary.changed += 1
        items.push({
          ...base,
          status: 'changed',
          pathExists: entry.info.exists,
          target: {
            path: targetCandidate.path,
            workspaceId: targetCandidate.existingWorkspaceId,
            title: targetCandidate.existingWorkspaceTitle,
            existingWorkspace: targetCandidate.existingWorkspaceId !== null,
            confidence: targetCandidate.confidence,
            reasons: targetCandidate.reasons,
            score: targetCandidate.score,
          },
          hints: [],
          recycled: null,
          recycleHistoryCount: recycleEntries.length,
        })
        continue
      }

      if (entry.info.exists) {
        // No confident relocation was found: this really is the current
        // (empty) workspace directory, so remember its identity and move on.
        entry.snapshot = await this.captureSnapshot(workspace, entry.info.stat, now, entry.previousSnapshot)
        summary.healthy += 1
        items.push({ ...base, status: 'ok', pathExists: true, target: null, hints: [], recycled: null, recycleHistoryCount: 0 })
        continue
      }

      if (validRecycle !== undefined) {
        summary.recycled += 1
        items.push({
          ...base,
          status: 'recycled',
          pathExists: false,
          target: null,
          hints: [],
          recycled: {
            deletedAt: validRecycle.deletedAt,
            itemName: validRecycle.itemName,
            dataKind: validRecycle.dataKind,
            originalPath: validRecycle.originalPath,
          },
          recycleHistoryCount: recycleEntries.length,
        })
        continue
      }

      const hints = candidates
        .filter(candidate => candidate.ambiguous || candidate.nameScore >= 0.75 || candidate.score >= 30)
        .slice(0, 3)
        .map(candidate => ({
          path: candidate.path,
          workspaceId: candidate.existingWorkspaceId,
          title: candidate.existingWorkspaceTitle,
          existingWorkspace: candidate.existingWorkspaceId !== null,
          confidence: 'low',
          reasons: candidate.reasons,
          score: candidate.score,
        }))
      summary.missing += 1
      items.push({
        ...base,
        status: 'missing',
        pathExists: false,
        target: null,
        hints,
        recycled: null,
        recycleHistoryCount: recycleEntries.length,
      })
    }
    summary.issues = summary.changed + summary.recycled + summary.missing

    if (JSON.stringify(this.state) !== before) await this.persist()

    return {
      scannedAt: nowIso,
      platform: this.platform,
      workspaces: items,
      summary,
      capabilities: {
        recycleBin: this.platform === 'win32',
        directoryLinks: this.platform === 'win32' || this.platform === 'linux' || this.platform === 'darwin',
      },
    }
  }

  enqueueMutation(operation) {
    const run = this.mutationTail.then(operation, operation)
    this.mutationTail = run.then(() => undefined, () => undefined)
    return run
  }

  async removeWorkspace(workspaceId) {
    await this.ensureLoaded()
    if (typeof workspaceId !== 'string' || workspaceId.length === 0) {
      throw new DoctorError('invalid-request', '缺少 workspaceId', 400)
    }
    return await this.enqueueMutation(async () => {
      const workspace = this.registry.get(workspaceId)
      if (workspace === undefined) {
        throw new DoctorError('workspace-not-found', 'DSH 工作区不存在或已删除', 404, { workspaceId })
      }
      const workspacePath = this.workspacePath(workspace)
      const info = await inspectDirectory(workspacePath)
      if (info.exists) {
        throw new DoctorError(
          'workspace-healthy',
          '该工作区的文件夹当前存在；为避免误删，只能清理路径失效的工作区记录',
          409,
          { workspaceId, path: workspacePath },
        )
      }
      const before = JSON.stringify(this.state)
      const title = workspace.title
      const oldPath = workspacePath
      const deleted = await this.registry.delete(workspace.id)
      if (!deleted) {
        throw new DoctorError('workspace-not-found', 'DSH 工作区不存在或已删除', 404, { workspaceId })
      }
      delete this.state.snapshots[String(workspace.id)]
      this.state.bridges = this.state.bridges.filter(bridge => bridge?.workspaceId !== String(workspace.id))
      if (JSON.stringify(this.state) !== before) await this.persist()
      return {
        status: 'removed',
        workspaceId: String(workspace.id),
        title,
        path: oldPath,
        note: '仅移除了 DSH 工作区登记；目录、回收站内容与会话日志均未删除。',
      }
    })
  }

  async rollbackBridge(oldPath, newCanonical) {
    const result = await this.removeBridgeLink(oldPath, newCanonical)
    if (result.removed === false && result.absent !== true) {
      this.logger.warn?.(`[workspace-doctor] failed to roll back compatibility link ${oldPath}: ${result.error ?? result.reason}`)
    }
  }

  async removeBridgeLink(oldPath, newCanonical) {
    try {
      // Node on Windows reports a junction as a directory for lstat/readlink.
      // File identity via stat is the reliable test: only remove oldPath with
      // non-recursive rmdir when it still resolves to the exact target inode.
      const [oldStat, targetStat] = await Promise.all([
        fs.stat(oldPath, { bigint: true }),
        fs.stat(newCanonical, { bigint: true }),
      ])
      if (!oldStat.isDirectory() || !targetStat.isDirectory()) {
        return { removed: false, absent: false, reason: 'not-a-directory-link' }
      }
      if (identityKey(oldStat) !== identityKey(targetStat)) {
        return { removed: false, absent: false, reason: 'identity-mismatch' }
      }
      await fs.rmdir(oldPath)
      return { removed: true, absent: false }
    } catch (error) {
      if (error?.code === 'ENOENT') return { removed: false, absent: true }
      return { removed: false, absent: false, reason: 'remove-failed', error: String(error) }
    }
  }

  async hideBridgeLink(oldPath) {
    if (this.platform !== 'win32') return { hidden: false, supported: false }
    const attrib = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'attrib.exe')
    try {
      // `/L` changes the reparse-point link itself instead of following the
      // junction and hiding the real target directory.
      await execFileAsync(attrib, ['+H', '+S', '/L', oldPath], { windowsHide: true })
      return { hidden: true, supported: true }
    } catch (error) {
      this.logger.warn?.(`[workspace-doctor] failed to hide compatibility link ${oldPath}: ${String(error)}`)
      return { hidden: false, supported: true, error: error instanceof Error ? error.message : String(error) }
    }
  }

  async migrateSessionDirectories(sessionIds, targetPath) {
    // DSH 0.4+ stores the workspace directories in the default environment,
    // while an individual Session keeps its header.cwd and working-directory
    // projection. Resuming every cold Session only to rewrite that spelling
    // would dispose it again, and the live client treats session/disposed as
    // removal of the sidebar row. The hidden compatibility junction already
    // resolves every old cwd to the relocated main directory, so leave these
    // Sessions attached to their environment on DSH 0.4+.
    if (this.usesEnvironmentRegistry()) {
      return { available: true, migrated: [], failed: [], managedByEnvironment: true }
    }
    const agents = this.agents
    const workingDirectory = this.workingDirectory
    if (!agents || typeof agents.get !== 'function' || typeof agents.resume !== 'function'
      || !workingDirectory || typeof workingDirectory.get !== 'function' || typeof workingDirectory.set !== 'function') {
      return {
        available: false,
        migrated: [],
        failed: sessionIds.map(sessionId => ({ sessionId: String(sessionId), error: 'session-directory-runtime-unavailable' })),
      }
    }
    const targetKey = normalizePathKey(targetPath, this.platform)
    const migrated = []
    const failed = []
    for (const rawId of sessionIds) {
      const sessionId = String(rawId)
      let handle = null
      try {
        let agent = agents.get(sessionId)
        if (agent === undefined) {
          handle = await agents.resume({ resumeSessionId: sessionId })
          agent = handle.agent
        }
        if (!agent) throw new Error('session-agent-unavailable')
        const current = workingDirectory.get(agent.session)
        if (typeof current !== 'string' || normalizePathKey(current, this.platform) !== targetKey) {
          await workingDirectory.set(agent, targetPath)
        }
        const committed = workingDirectory.get(agent.session)
        if (typeof committed !== 'string' || normalizePathKey(committed, this.platform) !== targetKey) {
          throw new Error(`working-directory-not-committed:${String(committed)}`)
        }
        migrated.push(sessionId)
      } catch (error) {
        failed.push({ sessionId, error: error instanceof Error ? error.message : String(error) })
      } finally {
        if (handle !== null) {
          try {
            await handle.dispose()
          } catch (error) {
            this.logger.warn?.(`[workspace-doctor] failed to dispose temporary session agent ${sessionId}: ${String(error)}`)
          }
        }
      }
    }
    return { available: true, migrated, failed }
  }

  async previewRelink(workspaceId, requestedPath) {
    await this.ensureLoaded()
    if (typeof workspaceId !== 'string' || workspaceId.length === 0) {
      throw new DoctorError('invalid-request', '缺少 workspaceId', 400)
    }
    if (typeof requestedPath !== 'string' || requestedPath.trim().length === 0 || !path.isAbsolute(requestedPath)) {
      throw new DoctorError('invalid-path', '新位置必须是绝对路径', 400)
    }
    const ws = this.registry.get(workspaceId)
    if (ws === undefined) {
      throw new DoctorError('workspace-not-found', 'DSH 工作区不存在或已删除', 404, { workspaceId })
    }
    const oldPath = this.workspacePath(ws)
    let newCanonical
    let newStat
    try {
      newCanonical = stripNamespace(await fs.realpath(requestedPath))
      newStat = await fs.stat(newCanonical)
    } catch (error) {
      throw new DoctorError('target-not-found', `新位置不存在或无法访问：${requestedPath}`, 400, { path: requestedPath, cause: String(error) })
    }
    if (!newStat.isDirectory()) {
      throw new DoctorError('target-not-directory', `新位置不是文件夹：${requestedPath}`, 400, { path: requestedPath })
    }
    const newKey = normalizePathKey(newCanonical, this.platform)
    if (newKey === normalizePathKey(oldPath, this.platform)) {
      throw new DoctorError('same-path', '新旧路径相同，无需更新', 400)
    }
    const oldInfo = await inspectDirectory(oldPath)
    const oldIsEmptyDirectory = oldInfo.exists && oldInfo.stat?.isDirectory() === true && await isDirectoryEmpty(oldPath)
    if (oldInfo.exists && !oldIsEmptyDirectory) {
      throw new DoctorError(
        'old-path-exists',
        '旧路径目前已是存在的文件夹，无法原地更新；请先确认旧路径是否被新目录占用',
        409,
        { path: oldPath },
      )
    }
    const parentInfo = await inspectDirectory(path.dirname(oldPath))
    if (!parentInfo.exists) {
      throw new DoctorError(
        'old-parent-missing',
        '旧路径的父目录也不存在，无法在旧路径建立兼容目录链接；请先把父目录恢复到原位置',
        409,
        { oldPath, parent: path.dirname(oldPath) },
      )
    }
    let target = this.registry.list().find(candidate =>
      String(candidate.id) !== String(ws.id)
      && normalizePathKey(this.workspacePath(candidate), this.platform) === newKey)
    if (target === undefined && typeof this.registry.resolveByPath === 'function') {
      try {
        const resolved = await this.registry.resolveByPath(newCanonical)
        if (resolved !== undefined && String(resolved.id) !== String(ws.id)) target = resolved
      } catch {
        // Preview only; the registry list already covers every owned canonical path.
      }
    }
    const oldBase = path.basename(oldPath)
    const newBase = path.basename(newCanonical)
    const nextTitle = ws.title === oldBase && newBase.length > 0 ? newBase : ws.title
    return {
      oldWorkspaceId: String(ws.id),
      oldTitle: ws.title,
      oldPath,
      sessionCount: ws.sessionIds.length,
      path: newCanonical,
      mode: target !== undefined ? 'merged' : 'inplace',
      existingWorkspace: target !== undefined,
      workspaceId: target ? String(target.id) : null,
      title: target ? target.title : nextTitle,
    }
  }

  async relinkWorkspace(workspaceId, requestedPath) {
    await this.ensureLoaded()
    if (typeof workspaceId !== 'string' || workspaceId.length === 0) {
      throw new DoctorError('invalid-request', '缺少 workspaceId', 400)
    }
    if (typeof requestedPath !== 'string' || requestedPath.trim().length === 0 || !path.isAbsolute(requestedPath)) {
      throw new DoctorError('invalid-path', '新位置必须是绝对路径', 400)
    }

    return await this.enqueueMutation(async () => {
      const ws = this.registry.get(workspaceId)
      if (ws === undefined) {
        throw new DoctorError('workspace-not-found', 'DSH 工作区不存在或已删除', 404, { workspaceId })
      }
      const oldPath = this.workspacePath(ws)
      const oldPathKey = normalizePathKey(oldPath, this.platform)

      let newCanonical
      let newStat
      try {
        newCanonical = stripNamespace(await fs.realpath(requestedPath))
        newStat = await fs.stat(newCanonical)
      } catch (error) {
        throw new DoctorError('target-not-found', `新位置不存在或无法访问：${requestedPath}`, 400, { path: requestedPath, cause: String(error) })
      }
      if (!newStat.isDirectory()) {
        throw new DoctorError('target-not-directory', `新位置不是文件夹：${requestedPath}`, 400, { path: requestedPath })
      }
      const newKey = normalizePathKey(newCanonical, this.platform)
      if (newKey === oldPathKey) {
        throw new DoctorError('same-path', '新旧路径相同，无需更新', 400)
      }

      const oldInfo = await inspectDirectory(oldPath)
      const oldIsEmptyDirectory = oldInfo.exists && oldInfo.stat?.isDirectory() === true && await isDirectoryEmpty(oldPath)
      if (oldInfo.exists && !oldIsEmptyDirectory) {
        throw new DoctorError(
          'old-path-exists',
          '旧路径目前已是存在的文件夹，无法原地更新；请先确认旧路径是否被新目录占用',
          409,
          { path: oldPath },
        )
      }

      const parent = path.dirname(oldPath)
      const parentInfo = await inspectDirectory(parent)
      if (!parentInfo.exists) {
        throw new DoctorError(
          'old-parent-missing',
          '旧路径的父目录也不存在，无法在旧路径建立兼容目录链接；请先把父目录恢复到原位置',
          409,
          { oldPath, parent },
        )
      }
      let bridgeCreated = false
      let emptyOldBackup = null
      if (oldIsEmptyDirectory) {
        // DSH recreates a missing workspace directory when a new session starts.
        // Move that empty shell aside; rollback restores it, success discards it.
        const backup = path.join(parent, `.workspace-doctor-empty-${process.pid}-${Date.now()}`)
        try {
          await fs.rename(oldPath, backup)
          emptyOldBackup = backup
        } catch (error) {
          throw new DoctorError('old-path-exists', `旧路径是一个空文件夹，但无法将其移开以创建兼容联接：${String(error)}`, 409, { path: oldPath })
        }
      }
      const rollbackLink = async () => {
        if (bridgeCreated) {
          await this.rollbackBridge(oldPath, newCanonical)
          bridgeCreated = false
        }
        if (emptyOldBackup !== null) {
          try {
            await fs.rename(emptyOldBackup, oldPath)
            emptyOldBackup = null
          } catch (error) {
            this.logger.warn?.(`[workspace-doctor] failed to restore the empty old directory ${oldPath}: ${String(error)}`)
          }
        }
      }
      const discardEmptyOldBackup = async () => {
        if (emptyOldBackup === null) return
        try {
          await fs.rmdir(emptyOldBackup)
          emptyOldBackup = null
        } catch (error) {
          this.logger.warn?.(`[workspace-doctor] failed to remove the empty backup directory ${emptyOldBackup}: ${String(error)}`)
        }
      }
      try {
        await fs.symlink(newCanonical, oldPath, this.platform === 'win32' ? 'junction' : 'dir')
        bridgeCreated = true
      } catch (error) {
        await rollbackLink()
        if (error?.code === 'EEXIST') {
          // A dangling link or an occupied directory cannot be distinguished
          // reliably through Node's Windows lstat, so never overwrite it.
          throw new DoctorError('old-path-exists', '旧路径仍被占用（目录或失效链接），无法创建兼容目录链接', 409, { path: oldPath })
        }
        throw new DoctorError('bridge-create-failed', `无法在旧路径创建兼容目录链接：${String(error)}`, 500, { oldPath })
      }
      try {
        const [linkedReal, linkedStat] = await Promise.all([
          fs.realpath(oldPath),
          fs.stat(oldPath, { bigint: true }),
        ])
        const targetStat = await fs.stat(newCanonical, { bigint: true })
        if (normalizePathKey(stripNamespace(linkedReal), this.platform) !== newKey
          || identityKey(linkedStat) !== identityKey(targetStat)) {
          throw new Error('link target mismatch')
        }
      } catch (error) {
        await rollbackLink()
        throw new DoctorError('bridge-verify-failed', `兼容目录链接校验失败：${String(error)}`, 500, { oldPath })
      }

      // Preflight every existing member while the compatibility link is alive.
      // Each original header cwd must canonicalize to the target so attachSession
      // accepts it; otherwise abort before touching registry state.
      let headers = []
      try {
        headers = [...ws.getSessionHeaders()]
      } catch (error) {
        await rollbackLink()
        throw new DoctorError('session-preflight-failed', `无法读取旧工作区的会话信息：${String(error)}`, 409, { workspaceId })
      }
      for (const header of headers) {
        if (typeof header.cwd !== 'string' || header.cwd.length === 0) {
          await rollbackLink()
          throw new DoctorError('session-preflight-failed', `会话 ${String(header.id)} 没有记录工作目录`, 409, { workspaceId })
        }
        let resolved
        try {
          resolved = stripNamespace(await fs.realpath(header.cwd))
        } catch (error) {
          await rollbackLink()
          throw new DoctorError(
            'session-path-unresolved',
            `会话 ${String(header.id)} 的原工作目录无法解析：${header.cwd}`,
            409,
            { workspaceId, sessionId: String(header.id), cwd: header.cwd },
          )
        }
        if (normalizePathKey(resolved, this.platform) !== newKey) {
          await rollbackLink()
          throw new DoctorError(
            'session-path-mismatch',
            `会话 ${String(header.id)} 的工作目录无法解析到所选新路径，已中止更新`,
            409,
            { workspaceId, sessionId: String(header.id), cwd: header.cwd, resolved },
          )
        }
      }

      let target = this.registry.list().find(candidate =>
        String(candidate.id) !== String(ws.id)
        && normalizePathKey(this.workspacePath(candidate), this.platform) === newKey)
      if (target === undefined && typeof this.registry.resolveByPath === 'function') {
        try {
          const resolved = await this.registry.resolveByPath(newCanonical)
          if (resolved !== undefined && String(resolved.id) !== String(ws.id)) target = resolved
        } catch {
          // resolveByPath is a convenience lookup only; list() already covered owned paths.
        }
      }
      const existingTarget = target !== undefined
      const existingTargetPath = existingTarget ? this.workspacePath(target) : null
      const memberIds = [...ws.sessionIds]
      const oldTitle = ws.title
      const existingBridgeIndex = this.state.bridges.findIndex(bridge => bridge
        && normalizePathKey(bridge.oldPath, this.platform) === oldPathKey
        && normalizePathKey(bridge.newPath, this.platform) === newKey)
      const buildBridgeRecord = (workspaceId) => ({
        oldPath,
        newPath: newCanonical,
        workspaceId: String(workspaceId),
        createdAt: existingBridgeIndex >= 0 ? this.state.bridges[existingBridgeIndex].createdAt : new Date(this.clock()).toISOString(),
      })
      const rememberBridge = (bridgeRecord) => {
        if (existingBridgeIndex >= 0) this.state.bridges[existingBridgeIndex] = bridgeRecord
        else this.state.bridges.push(bridgeRecord)
        if (this.state.bridges.length > 100) this.state.bridges = this.state.bridges.slice(-100)
      }

      if (!existingTarget) {
        // In-place relink: update the existing workspace through its registry
        // API so its stable id, display order and session account stay
        // untouched and the live workspace feed publishes an upsert for it.
        if (ws.host && typeof ws.host.candidateMatches === 'function') {
          let losing = []
          try {
            losing = memberIds.filter(sessionId => !ws.host.candidateMatches(sessionId, newCanonical))
          } catch {
            losing = []
          }
          if (losing.length > 0) {
            await rollbackLink()
            throw new DoctorError(
              'session-index-mismatch',
              '部分旧会话无法在更新路径后保留，已中止更新',
              409,
              { workspaceId, sessionIds: losing.map(String) },
            )
          }
        }
        const oldBase = path.basename(oldPath)
        const newBase = path.basename(newCanonical)
        const nextTitle = oldTitle === oldBase && newBase.length > 0 ? newBase : oldTitle
        try {
          await this.updateWorkspaceLocation(ws, newCanonical, nextTitle)
        } catch (error) {
          await rollbackLink()
          if (error instanceof DoctorError) throw error
          throw new DoctorError('inplace-update-failed', `无法原地更新工作区路径：${String(error)}`, 500, { workspaceId })
        }
        const keptSessionIds = [...ws.sessionIds].map(String)
        // Migrate each old Session's committed working directory, but keep the
        // old path as a hidden junction: Session headers are immutable and
        // other workspace tools may still canonicalize the old header path
        // through the registry. Hiding the link keeps it off the desktop while
        // preserving that lookup across restarts.
        const directoryMigration = await this.migrateSessionDirectories(keptSessionIds, newCanonical)
        const hidden = await this.hideBridgeLink(oldPath)
        await discardEmptyOldBackup()
        const bridgeRecord = { ...buildBridgeRecord(ws.id), hidden: hidden.hidden }
        rememberBridge(bridgeRecord)
        delete this.state.snapshots[String(ws.id)]
        await this.persist()
        return {
          status: 'updated',
          mode: 'inplace',
          oldWorkspaceId: String(ws.id),
          oldTitle,
          workspaceId: String(ws.id),
          title: ws.title,
          oldPath,
          path: newCanonical,
          merged: false,
          titleChanged: ws.title !== oldTitle,
          keptSessions: keptSessionIds.length,
          movedSessions: 0,
          totalSessions: memberIds.length,
          attachedSessionIds: [],
          migratedWorkingDirs: directoryMigration.migrated.length,
          failedSessions: directoryMigration.failed,
          bridgeRemoved: false,
          bridgeRetained: true,
          bridgeHidden: hidden.hidden,
          bridge: bridgeRecord,
        }
      }

      if (String(target.id) === String(ws.id)) {
        await rollbackLink()
        throw new DoctorError('target-invalid', '目标工作区解析异常，已中止更新', 500)
      }

      // The target path is already another workspace: unique-path registry
      // invariants make an in-place duplicate impossible, so merge explicitly.
      let deleted
      try {
        deleted = await this.registry.delete(ws.id)
      } catch (error) {
        await rollbackLink()
        throw new DoctorError('old-delete-failed', `无法移除旧工作区登记：${String(error)}`, 500, { workspaceId })
      }
      if (!deleted) {
        await rollbackLink()
        throw new DoctorError('workspace-not-found', 'DSH 工作区在更新过程中已被删除', 409, { workspaceId })
      }

      const attachedSessionIds = []
      const attachFailures = []
      for (const sessionId of memberIds) {
        try {
          await target.attachSession(sessionId)
          attachedSessionIds.push(String(sessionId))
        } catch (error) {
          attachFailures.push({ sessionId: String(sessionId), error: String(error) })
        }
      }

      const directoryMigration = await this.migrateSessionDirectories(attachedSessionIds, existingTargetPath)
      const failedSessions = [...attachFailures, ...directoryMigration.failed]
      const hidden = await this.hideBridgeLink(oldPath)
      await discardEmptyOldBackup()
      const bridgeRecord = { ...buildBridgeRecord(target.id), hidden: hidden.hidden }
      rememberBridge(bridgeRecord)
      delete this.state.snapshots[String(ws.id)]
      await this.persist()

      const result = {
        status: failedSessions.length === 0 ? 'updated' : 'partial',
        mode: 'merged',
        oldWorkspaceId: String(ws.id),
        oldTitle,
        workspaceId: String(target.id),
        title: target.title,
        oldPath,
        path: existingTargetPath,
        merged: true,
        movedSessions: attachedSessionIds.length,
        totalSessions: memberIds.length,
        attachedSessionIds,
        migratedWorkingDirs: directoryMigration.migrated.length,
        failedSessions,
        attachFailures,
        workingDirectoryFailures: directoryMigration.failed,
        bridgeRemoved: false,
        bridgeRetained: true,
        bridgeHidden: hidden.hidden,
        bridge: bridgeRecord,
      }
      if (failedSessions.length > 0) {
        throw new DoctorError(
          'partial-attach',
          `工作区已指向新位置，但有 ${failedSessions.length} 个会话未能迁移；旧路径兼容链接已保留，可稍后重试`,
          500,
          result,
        )
      }
      return result
    })
  }

  async ensureHiddenBridge(workspaceId, oldPath) {
    await this.ensureLoaded()
    return await this.enqueueMutation(async () => {
      const ws = this.registry.get(workspaceId)
      if (ws === undefined) {
        throw new DoctorError('workspace-not-found', 'DSH 工作区不存在或已删除', 404, { workspaceId })
      }
      if (typeof oldPath !== 'string' || oldPath.trim().length === 0 || !path.isAbsolute(oldPath)) {
        throw new DoctorError('invalid-path', '旧位置必须是绝对路径', 400)
      }
      const targetPath = this.workspacePath(ws)
      const targetInfo = await inspectDirectory(targetPath)
      if (!targetInfo.exists) {
        throw new DoctorError('target-not-found', `工作区路径不存在或无法访问：${targetPath}`, 409, { path: targetPath })
      }
      const oldKey = normalizePathKey(oldPath, this.platform)
      const targetKey = normalizePathKey(targetPath, this.platform)
      if (oldKey === targetKey) {
        throw new DoctorError('same-path', '旧路径与新路径相同', 400)
      }
      let linkCreated = false
      const oldInfo = await inspectDirectory(oldPath)
      if (oldInfo.exists) {
        if (identityKey(oldInfo.stat) !== identityKey(targetInfo.stat)) {
          throw new DoctorError(
            'old-path-exists',
            '旧路径目前是一个独立目录（不是指向新路径的兼容联接），请先迁移或移走其中内容',
            409,
            { oldPath },
          )
        }
      } else {
        const parentInfo = await inspectDirectory(path.dirname(oldPath))
        if (!parentInfo.exists) {
          throw new DoctorError('old-parent-missing', '旧路径的父目录不存在，无法创建兼容联接', 409, { oldPath })
        }
        try {
          await fs.symlink(targetPath, oldPath, this.platform === 'win32' ? 'junction' : 'dir')
          linkCreated = true
        } catch (error) {
          throw new DoctorError('bridge-create-failed', `无法在旧路径创建兼容联接：${String(error)}`, 500, { oldPath })
        }
      }
      try {
        const [linkedReal, linkedStat] = await Promise.all([
          fs.realpath(oldPath),
          fs.stat(oldPath, { bigint: true }),
        ])
        const targetStat = await fs.stat(targetPath, { bigint: true })
        if (normalizePathKey(stripNamespace(linkedReal), this.platform) !== targetKey
          || identityKey(linkedStat) !== identityKey(targetStat)) {
          throw new Error('link target mismatch')
        }
      } catch (error) {
        if (linkCreated) await this.rollbackBridge(oldPath, targetPath)
        throw new DoctorError('bridge-verify-failed', `兼容联接校验失败：${String(error)}`, 500, { oldPath })
      }
      const hidden = await this.hideBridgeLink(oldPath)
      const rawRecord = ws.host && typeof ws.host.table === 'function'
        ? ws.host.table().get(ws.id)
        : undefined
      const memberIds = [...(rawRecord?.sessionIds ?? ws.record?.sessionIds ?? ws.sessionIds)].map(String)
      if (ws.host && typeof ws.host.rememberSessionPath === 'function') {
        for (const sessionId of memberIds) {
          try { ws.host.rememberSessionPath(sessionId, targetPath) } catch { /* index best-effort */ }
        }
      }
      const migration = await this.migrateSessionDirectories(memberIds, targetPath)
      try {
        if (typeof ws.setTitle === 'function') await ws.setTitle(ws.title)
      } catch (error) {
        this.logger.warn?.(`[workspace-doctor] failed to republish restored workspace membership: ${String(error)}`)
      }
      const existingIndex = this.state.bridges.findIndex(bridge => bridge
        && String(bridge.workspaceId) === String(ws.id)
        && normalizePathKey(bridge.oldPath, this.platform) === oldKey
        && normalizePathKey(bridge.newPath, this.platform) === targetKey)
      const bridgeRecord = {
        oldPath,
        newPath: targetPath,
        workspaceId: String(ws.id),
        createdAt: existingIndex >= 0 ? this.state.bridges[existingIndex].createdAt : new Date(this.clock()).toISOString(),
        hidden: hidden.hidden,
      }
      if (existingIndex >= 0) this.state.bridges[existingIndex] = bridgeRecord
      else this.state.bridges.push(bridgeRecord)
      if (this.state.bridges.length > 100) this.state.bridges = this.state.bridges.slice(-100)
      await this.persist()
      return {
        status: 'secured',
        workspaceId: String(ws.id),
        oldPath,
        path: targetPath,
        linkCreated,
        hidden: hidden.hidden,
        migratedWorkingDirs: migration.migrated.length,
        totalSessions: memberIds.length,
        failedSessions: migration.failed,
        sessionIds: [...ws.sessionIds].map(String),
        bridge: bridgeRecord,
      }
    })
  }
}
