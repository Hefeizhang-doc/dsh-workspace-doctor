import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { DoctorError, DoctorService } from '../lib/doctor.js'
import { parseRecycleInfo, normalizePathKey } from '../lib/recycle.js'

class FakeWorkspace {
  constructor(registry, id, workspacePath, title, sessionIds) {
    this.registry = registry
    this.id = id
    this.path = workspacePath
    this.title = title
    this.sessionIds = [...sessionIds]
    this.createdAt = new Date().toISOString()
    this.updatedAt = this.createdAt
  }

  get headers() {
    return this.registry.headers
  }

  async mutate(change) {
    const record = {
      path: this.path,
      title: this.title,
      sessionIds: [...this.sessionIds],
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
    const next = change(record)
    this.path = next.path
    this.title = next.title
    this.sessionIds = [...next.sessionIds]
    this.updatedAt = new Date().toISOString()
    return next
  }

  getSessionHeaders() {
    return this.sessionIds.map(sessionId => {
      const header = this.headers.get(sessionId)
      if (header === undefined) throw new Error(`missing header ${sessionId}`)
      return header
    })
  }

  async attachSession(sessionId) {
    if (this.sessionIds.includes(sessionId)) return
    const header = this.headers.get(sessionId)
    if (header === undefined) throw new Error(`unknown session ${sessionId}`)
    const canonical = await fs.realpath(header.cwd)
    const own = await fs.realpath(this.path)
    if (normalizePathKey(canonical) !== normalizePathKey(own)) {
      throw new Error(`cannot attach ${sessionId}: cwd resolves to ${canonical}, expected ${own}`)
    }
    this.sessionIds.unshift(sessionId)
  }
}

class FakeRegistry {
  constructor() {
    this.workspaces = new Map()
    this.headers = new Map()
    this.next = 1
  }

  addWorkspace(workspacePath, title, sessionIds = []) {
    const id = `ws-${this.next++}`
    const workspace = new FakeWorkspace(this, id, workspacePath, title, sessionIds)
    this.workspaces.set(id, workspace)
    return workspace
  }

  addSession(id, cwd) {
    this.headers.set(id, { id, cwd, createdAt: Date.now() })
  }

  list() {
    return [...this.workspaces.values()]
  }

  get(id) {
    return this.workspaces.get(id)
  }

  async create(targetPath, title) {
    const canonical = await fs.realpath(targetPath)
    const stat = await fs.stat(canonical)
    if (!stat.isDirectory()) throw new Error('not a directory')
    for (const workspace of this.workspaces.values()) {
      if (normalizePathKey(workspace.path) === normalizePathKey(canonical)) return workspace
    }
    const workspace = this.addWorkspace(canonical, title ?? path.basename(canonical), [])
    return workspace
  }

  async delete(id) {
    return this.workspaces.delete(id)
  }

  async resolveByPath(targetPath) {
    const canonical = await fs.realpath(targetPath)
    for (const workspace of this.workspaces.values()) {
      if (normalizePathKey(workspace.path) === normalizePathKey(canonical)) return workspace
    }
    return undefined
  }
}

async function withTempDir(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-workspace-doctor-'))
  try {
    await run(directory)
  } finally {
    // Remove any compatibility junction first so recursive cleanup never walks
    // into the same directory object through two spellings.
    const entries = await fs.readdir(directory, { withFileTypes: true }).catch(() => [])
    const byIdentity = new Map()
    for (const entry of entries) {
      const entryPath = path.join(directory, entry.name)
      try {
        const stat = await fs.stat(entryPath, { bigint: true })
        const identity = `${stat.dev}:${stat.ino}`
        if (!byIdentity.has(identity)) byIdentity.set(identity, [])
        byIdentity.get(identity).push(entryPath)
      } catch {
        // Missing or inaccessible entry is removed by the final recursive cleanup.
      }
    }
    for (const paths of byIdentity.values()) {
      if (paths.length < 2) continue
      for (const entryPath of paths) {
        try {
          const real = await fs.realpath(entryPath)
          if (normalizePathKey(real) !== normalizePathKey(entryPath)) {
            await fs.rmdir(entryPath)
          }
        } catch {
          // Best-effort test cleanup.
        }
      }
    }
    await fs.rm(directory, { recursive: true, force: true }).catch(() => {})
  }
}

const silentLogger = { warn() {} }

function attachFakeWorkingDirectoryRuntime(service) {
  const directories = new Map()
  const disposed = []
  const agents = {
    get() { return undefined },
    async resume({ resumeSessionId }) {
      return {
        agent: { session: { id: resumeSessionId } },
        async dispose() { disposed.push(resumeSessionId) },
      }
    },
  }
  const workingDirectory = {
    get(session) { return directories.get(session.id) },
    async set(agent, target) {
      directories.set(agent.session.id, target)
      return target
    },
  }
  service.setRuntime({ agents, workingDirectory })
  return { directories, disposed }
}

test('relink updates the workspace in place, migrates session directories and keeps a hidden compatibility link', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Project A')
    const newPath = path.join(root, 'Project A renamed')
    const dataDir = path.join(root, '.doctor')
    await fs.mkdir(oldPath)
    await fs.writeFile(path.join(oldPath, 'notes.txt'), 'keep me')
    const registry = new FakeRegistry()
    registry.addSession('session-1', oldPath)
    registry.addSession('session-2', oldPath)
    const workspace = registry.addWorkspace(oldPath, 'Project A', ['session-1', 'session-2'])
    const service = new DoctorService({ registry, dataDir, logger: silentLogger })
    const runtime = attachFakeWorkingDirectoryRuntime(service)

    const before = await service.scan()
    assert.equal(before.summary.healthy, 1)
    assert.equal(before.workspaces[0].status, 'ok')

    await fs.rename(oldPath, newPath)
    await fs.writeFile(path.join(newPath, 'after.txt'), 'new work')

    const changed = await service.scan()
    assert.equal(changed.summary.changed, 1)
    assert.equal(changed.workspaces[0].status, 'changed')
    assert.equal(normalizePathKey(changed.workspaces[0].target.path), normalizePathKey(newPath))
    assert.equal(changed.workspaces[0].target.confidence, 'high')
    assert.ok(changed.workspaces[0].target.reasons.includes('same-identity'))
    assert.equal(await fs.readFile(path.join(newPath, 'notes.txt'), 'utf8'), 'keep me')

    const preview = await service.previewRelink(workspace.id, newPath)
    assert.equal(preview.mode, 'inplace')
    assert.equal(preview.existingWorkspace, false)
    assert.equal(preview.sessionCount, 2)
    assert.equal(preview.oldTitle, 'Project A')
    assert.equal(preview.title, 'Project A renamed')
    assert.equal(normalizePathKey(preview.path), normalizePathKey(newPath))

    const result = await service.relinkWorkspace(workspace.id, newPath)
    assert.equal(result.status, 'updated')
    assert.equal(result.mode, 'inplace')
    assert.equal(result.merged, false)
    assert.equal(result.oldTitle, 'Project A')
    assert.equal(result.title, 'Project A renamed')
    assert.equal(result.titleChanged, true)
    assert.equal(result.movedSessions, 0)
    assert.equal(result.keptSessions, 2)
    assert.equal(result.totalSessions, 2)
    assert.equal(result.workspaceId, workspace.id)
    assert.ok(result.bridge)
    assert.equal(result.bridgeRemoved, false)
    assert.equal(result.bridgeRetained, true)
    assert.equal(result.bridgeHidden, process.platform === 'win32')
    assert.equal(result.migratedWorkingDirs, 2)
    assert.deepEqual(result.failedSessions, [])
    assert.deepEqual(runtime.disposed.sort(), ['session-1', 'session-2'])
    assert.equal(normalizePathKey(runtime.directories.get('session-1')), normalizePathKey(newPath))
    assert.equal(normalizePathKey(runtime.directories.get('session-2')), normalizePathKey(newPath))
    assert.equal(registry.list().length, 1)
    const updated = registry.get(workspace.id)
    assert.equal(updated, workspace)
    assert.deepEqual(new Set(updated.sessionIds), new Set(['session-1', 'session-2']))
    assert.equal(normalizePathKey(updated.path), normalizePathKey(newPath))
    assert.equal(updated.title, 'Project A renamed')

    // The old path stays as a hidden junction so immutable Session headers and
    // other workspace tools keep canonicalizing it to the updated workspace.
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(newPath))
    assert.equal(await fs.readFile(path.join(oldPath, 'after.txt'), 'utf8'), 'new work')
    assert.equal(await fs.readFile(path.join(newPath, 'after.txt'), 'utf8'), 'new work')

    const after = await service.scan()
    assert.equal(after.summary.healthy, 1)
    assert.equal(after.summary.issues, 0)
    assert.equal(after.workspaces[0].workspaceId, result.workspaceId)
    assert.equal(after.workspaces[0].workspaceId, workspace.id)
    assert.equal(after.workspaces[0].title, 'Project A renamed')
    assert.equal(normalizePathKey(after.workspaces[0].bridge.oldPath), normalizePathKey(oldPath))
    assert.equal(after.workspaces[0].bridge.hidden, process.platform === 'win32')
  })
})

test('in-place relink preserves a custom workspace title', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'folder-before')
    const newPath = path.join(root, 'folder-after')
    await fs.mkdir(oldPath)
    const registry = new FakeRegistry()
    const workspace = registry.addWorkspace(oldPath, 'My custom research workspace', [])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    attachFakeWorkingDirectoryRuntime(service)
    await service.scan()
    await fs.rename(oldPath, newPath)
    const result = await service.relinkWorkspace(workspace.id, newPath)
    assert.equal(result.mode, 'inplace')
    assert.equal(result.title, 'My custom research workspace')
    assert.equal(result.titleChanged, false)
    assert.equal(workspace.id, result.workspaceId)
    assert.equal(workspace.title, 'My custom research workspace')
    assert.equal(normalizePathKey(workspace.path), normalizePathKey(newPath))
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(newPath))
  })
})

test('in-place relink keeps the compatibility link only when session directory runtime is unavailable', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Old Folder')
    const newPath = path.join(root, 'New Folder')
    await fs.mkdir(oldPath)
    const registry = new FakeRegistry()
    registry.addSession('session-1', oldPath)
    const workspace = registry.addWorkspace(oldPath, 'Old Folder', ['session-1'])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    await service.scan()
    await fs.rename(oldPath, newPath)
    const result = await service.relinkWorkspace(workspace.id, newPath)
    assert.equal(result.mode, 'inplace')
    assert.equal(result.workspaceId, workspace.id)
    assert.equal(result.bridgeRemoved, false)
    assert.equal(result.bridgeRetained, true)
    assert.ok(result.bridge)
    assert.equal(result.failedSessions.length, 1)
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(newPath))
  })
})

test('scan identifies a moved directory whose new path is already registered as a workspace', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Alpha')
    const temporaryNewPath = path.join(root, 'Alpha-new')
    const registry = new FakeRegistry()
    await fs.mkdir(oldPath)
    await fs.writeFile(path.join(oldPath, 'a.txt'), 'a')
    await fs.writeFile(path.join(oldPath, 'b.txt'), 'b')
    registry.addSession('old-session', oldPath)
    const oldWorkspace = registry.addWorkspace(oldPath, 'Alpha', ['old-session'])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    const runtime = attachFakeWorkingDirectoryRuntime(service)
    await service.scan()

    await fs.rename(oldPath, temporaryNewPath)
    // Simulate DSH already registering the new path as a separate workspace.
    registry.addSession('target-session', temporaryNewPath)
    const targetWorkspace = registry.addWorkspace(temporaryNewPath, 'Alpha new', ['target-session'])

    const changed = await service.scan()
    const oldItem = changed.workspaces.find(item => item.workspaceId === oldWorkspace.id)
    assert.equal(oldItem.status, 'changed')
    assert.equal(oldItem.target.existingWorkspace, true)
    assert.equal(oldItem.target.workspaceId, targetWorkspace.id)
    assert.equal(oldItem.target.confidence, 'high')

    const preview = await service.previewRelink(oldWorkspace.id, temporaryNewPath)
    assert.equal(preview.mode, 'merged')
    assert.equal(preview.existingWorkspace, true)
    assert.equal(preview.workspaceId, targetWorkspace.id)
    assert.equal(preview.title, 'Alpha new')
    assert.equal(preview.sessionCount, 1)

    const result = await service.relinkWorkspace(oldWorkspace.id, temporaryNewPath)
    assert.equal(result.mode, 'merged')
    assert.equal(result.merged, true)
    assert.equal(result.oldTitle, 'Alpha')
    assert.equal(result.title, 'Alpha new')
    assert.equal(result.workspaceId, targetWorkspace.id)
    assert.equal(result.movedSessions, 1)
    assert.equal(result.migratedWorkingDirs, 1)
    assert.ok(result.bridge)
    assert.equal(result.bridgeRemoved, false)
    assert.equal(result.bridgeRetained, true)
    assert.equal(normalizePathKey(runtime.directories.get('old-session')), normalizePathKey(temporaryNewPath))
    assert.deepEqual(new Set(targetWorkspace.sessionIds), new Set(['target-session', 'old-session']))
    assert.equal(registry.list().length, 1)
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(temporaryNewPath))
  })
})

test('name-only relocation is offered for an unregistered sibling, but a separately registered target is only a low-confidence hint', async () => {
  await withTempDir(async (root) => {
    const missingPath = path.join(root, 'Notes')
    const candidatePath = path.join(root, 'Notes (2)')
    await fs.mkdir(candidatePath)
    const registry = new FakeRegistry()
    const missing = registry.addWorkspace(missingPath, 'Notes', [])
    missing.createdAt = new Date(Date.now() - 10 * 86400000).toISOString()
    missing.updatedAt = missing.createdAt
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })

    const first = await service.scan()
    const firstItem = first.workspaces.find(item => item.workspaceId === missing.id)
    assert.equal(firstItem.status, 'changed')
    assert.equal(firstItem.target.existingWorkspace, false)
    assert.equal(firstItem.target.confidence, 'medium')
    assert.ok(firstItem.target.reasons.includes('name-renamed-copy'))

    // Once that sibling belongs to another DSH workspace, a name-only match is
    // not enough to auto-merge it; it remains a manually confirmable hint.
    const candidateWorkspace = registry.addWorkspace(candidatePath, 'Notes (2)', [])
    const second = await service.scan()
    const secondItem = second.workspaces.find(item => item.workspaceId === missing.id)
    assert.equal(secondItem.status, 'missing')
    assert.equal(secondItem.target, null)
    assert.equal(secondItem.hints.length, 1)
    assert.equal(secondItem.hints[0].workspaceId, candidateWorkspace.id)
  })
})

test('a rename made before the first scan is found from a unique folder-creation-time signature', async () => {
  await withTempDir(async (root) => {
    const missingPath = path.join(root, '新建文件夹')
    const renamedPath = path.join(root, 'liangha')
    await fs.mkdir(renamedPath)
    await fs.writeFile(path.join(renamedPath, 'quant.txt'), 'session output')
    const birthtimeMs = Number((await fs.stat(renamedPath, { bigint: true })).birthtimeNs / 1000000n)
    const registry = new FakeRegistry()
    const workspace = registry.addWorkspace(missingPath, '新建文件夹', [])
    // DSH registration follows folder creation by a few seconds in this case.
    workspace.createdAt = new Date(birthtimeMs + 18_300).toISOString()
    workspace.updatedAt = workspace.createdAt
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })

    const result = await service.scan()
    const item = result.workspaces.find(entry => entry.workspaceId === workspace.id)
    assert.equal(item.status, 'changed')
    assert.equal(item.target.existingWorkspace, false)
    assert.equal(item.target.confidence, 'medium')
    assert.deepEqual(normalizePathKey(item.target.path), normalizePathKey(renamedPath))
    assert.ok(item.target.reasons.includes('creation-time-match'))
    assert.equal(result.summary.changed, 1)
  })
})

test('multiple folders created in the same time window are never auto-merged', async () => {
  await withTempDir(async (root) => {
    const first = path.join(root, 'liangha-a')
    const second = path.join(root, 'liangha-b')
    await fs.mkdir(first)
    await fs.mkdir(second)
    const firstBirth = Number((await fs.stat(first, { bigint: true })).birthtimeNs / 1000000n)
    const secondBirth = Number((await fs.stat(second, { bigint: true })).birthtimeNs / 1000000n)
    const registry = new FakeRegistry()
    const workspace = registry.addWorkspace(path.join(root, 'old-workspace'), 'old-workspace', [])
    workspace.createdAt = new Date(Math.max(firstBirth, secondBirth) + 5000).toISOString()
    workspace.updatedAt = workspace.createdAt
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })

    const result = await service.scan()
    const item = result.workspaces.find(entry => entry.workspaceId === workspace.id)
    assert.equal(item.status, 'missing')
    assert.equal(item.target, null)
    assert.equal(item.hints.length, 2)
    assert.ok(item.hints.every(hint => hint.reasons.includes('creation-time-ambiguous')))
  })
})

test('confirmed recycle-bin entry marks a missing workspace as recycled and stale history does not', async () => {
  await withTempDir(async (root) => {
    const missingPath = path.join(root, 'Deleted Project')
    const registry = new FakeRegistry()
    const workspace = registry.addWorkspace(missingPath, 'Deleted Project', [])
    const createdAt = Date.now()
    workspace.createdAt = new Date(createdAt).toISOString()
    const service = new DoctorService({
      registry,
      dataDir: path.join(root, '.doctor'),
      logger: silentLogger,
      recycleScanner: async () => [{
        originalPath: missingPath,
        key: normalizePathKey(missingPath),
        deletedAt: new Date(createdAt + 1000).toISOString(),
        itemName: '$RABC123',
        dataKind: 'directory',
      }],
    })
    const result = await service.scan()
    const item = result.workspaces.find(entry => entry.workspaceId === workspace.id)
    assert.equal(item.status, 'recycled')
    assert.equal(item.recycled.itemName, '$RABC123')
    assert.equal(result.summary.recycled, 1)

    const staleService = new DoctorService({
      registry,
      dataDir: path.join(root, '.doctor-stale'),
      logger: silentLogger,
      recycleScanner: async () => [{
        originalPath: missingPath,
        key: normalizePathKey(missingPath),
        deletedAt: new Date(createdAt - 86400000).toISOString(),
        itemName: '$ROLD123',
        dataKind: 'directory',
      }],
    })
    const stale = await staleService.scan()
    const staleItem = stale.workspaces.find(entry => entry.workspaceId === workspace.id)
    assert.equal(staleItem.status, 'missing')
    assert.equal(staleItem.recycled, null)
    assert.equal(staleItem.recycleHistoryCount, 1)
  })
})

test('automatic scans are served from cache for 24 hours while manual force scans always run', async () => {
  await withTempDir(async (root) => {
    const workspacePath = path.join(root, 'Daily')
    await fs.mkdir(workspacePath)
    const registry = new FakeRegistry()
    registry.addWorkspace(workspacePath, 'Daily', [])
    let now = Date.parse('2026-12-18T00:00:00.000Z')
    let recycleScans = 0
    const service = new DoctorService({
      registry,
      dataDir: path.join(root, '.doctor'),
      clock: () => now,
      recycleScanner: async () => { recycleScans += 1; return [] },
      logger: silentLogger,
    })
    const first = await service.getOrScan()
    assert.equal(first.cached, false)
    assert.equal(recycleScans, 1)
    assert.equal(Date.parse(first.nextAutoScanAt) - Date.parse(first.scannedAt), 24 * 3600 * 1000)

    now += 60 * 60 * 1000
    const cached = await service.getOrScan()
    assert.equal(cached.cached, true)
    assert.equal(cached.scannedAt, first.scannedAt)
    assert.equal(recycleScans, 1)

    const manual = await service.getOrScan({ force: true })
    assert.equal(manual.cached, false)
    assert.equal(recycleScans, 2)

    now = Date.parse(manual.scannedAt) + 24 * 3600 * 1000
    const nextDay = await service.getOrScan()
    assert.equal(nextDay.cached, false)
    assert.equal(recycleScans, 3)
  })
})

test('custom scan intervals support hours/days/calendar months and reject invalid settings', async () => {
  await withTempDir(async (root) => {
    const workspacePath = path.join(root, 'CustomInterval')
    await fs.mkdir(workspacePath)
    const registry = new FakeRegistry()
    registry.addWorkspace(workspacePath, 'CustomInterval', [])
    const clock = { now: Date.parse('2026-01-15T10:00:00.000Z') }
    let scans = 0
    const service = new DoctorService({
      registry,
      dataDir: path.join(root, '.doctor'),
      clock: () => clock.now,
      recycleScanner: async () => { scans += 1; return [] },
      logger: silentLogger,
    })

    await assert.rejects(() => service.updateSettings({ scanInterval: { value: 0, unit: 'hours' } }),
      (error) => error instanceof DoctorError && error.code === 'invalid-scan-interval')
    await assert.rejects(() => service.updateSettings({ scanInterval: { value: 1.5, unit: 'hours' } }),
      (error) => error instanceof DoctorError && error.code === 'invalid-scan-interval')
    await assert.rejects(() => service.updateSettings({ scanInterval: { value: 2, unit: 'minutes' } }),
      (error) => error instanceof DoctorError && error.code === 'invalid-scan-unit')

    await service.updateSettings({ scanInterval: { value: 6, unit: 'hours' } })
    const first = await service.getOrScan()
    assert.equal(first.cached, false)
    assert.deepEqual(first.scanInterval, { value: 6, unit: 'hours' })
    assert.equal(Date.parse(first.nextAutoScanAt) - Date.parse(first.scannedAt), 6 * 3600 * 1000)

    clock.now += 5 * 3600 * 1000
    const early = await service.getOrScan()
    assert.equal(early.cached, true)
    assert.equal(scans, 1)

    clock.now += 3600 * 1000
    const due = await service.getOrScan()
    assert.equal(due.cached, false)
    assert.equal(scans, 2)

    const monthSetting = await service.updateSettings({ scanInterval: { value: 1, unit: 'months' } })
    assert.deepEqual(monthSetting.scanInterval, { value: 1, unit: 'months' })
    const monthly = await service.getOrScan()
    assert.equal(monthly.cached, true)
    assert.equal(monthly.scanInterval.unit, 'months')
    assert.equal(monthly.nextAutoScanAt, '2026-02-15T16:00:00.000Z')

    const reloaded = new DoctorService({
      registry,
      dataDir: path.join(root, '.doctor'),
      clock: () => clock.now,
      recycleScanner: async () => { scans += 1; return [] },
      logger: silentLogger,
    })
    const afterRestart = await reloaded.getOrScan()
    assert.equal(afterRestart.cached, true)
    assert.deepEqual(afterRestart.scanInterval, { value: 1, unit: 'months' })
    assert.equal(scans, 2)
  })
})

test('cleanup removes only stale workspace registration and refuses healthy workspaces', async () => {
  await withTempDir(async (root) => {
    const healthyPath = path.join(root, 'Healthy')
    const missingPath = path.join(root, 'Gone')
    await fs.mkdir(healthyPath)
    const registry = new FakeRegistry()
    registry.addSession('s1', missingPath)
    const healthy = registry.addWorkspace(healthyPath, 'Healthy', [])
    const stale = registry.addWorkspace(missingPath, 'Gone', ['s1'])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    await assert.rejects(() => service.removeWorkspace(healthy.id), (error) => {
      return error instanceof DoctorError && error.code === 'workspace-healthy' && error.status === 409
    })
    const result = await service.removeWorkspace(stale.id)
    assert.equal(result.status, 'removed')
    assert.equal(registry.get(stale.id), undefined)
    assert.equal(registry.get(healthy.id), healthy)
    assert.ok(registry.headers.has('s1'), 'session headers/logs must remain')
  })
})

test('relink refuses an occupied old path without altering the target or registry', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Old')
    const newPath = path.join(root, 'New')
    await fs.mkdir(oldPath)
    await fs.mkdir(newPath)
    await fs.writeFile(path.join(oldPath, 'occupied.txt'), 'occupied')
    const registry = new FakeRegistry()
    const workspace = registry.addWorkspace(oldPath, 'Old', [])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    await assert.rejects(() => service.relinkWorkspace(workspace.id, newPath), (error) => {
      return error instanceof DoctorError && error.code === 'old-path-exists'
    })
    assert.equal(registry.list().length, 1)
    assert.equal(registry.get(workspace.id).path, oldPath)
    assert.equal((await fs.lstat(oldPath)).isSymbolicLink(), false)
  })
})

test('parseRecycleInfo reads UTF-16LE v2 metadata and deletion timestamp', () => {
  const originalPath = 'E:\\Users\\demo\\Desktop\\项目'
  const pathBytes = Buffer.from(`${originalPath}\0`, 'utf16le')
  const buffer = Buffer.alloc(28 + pathBytes.length)
  buffer.writeBigUInt64LE(2n, 0)
  buffer.writeBigUInt64LE(1234n, 8)
  const milliseconds = Date.parse('2026-12-17T01:02:03.000Z')
  const filetime = BigInt(milliseconds) * 10000n + 116444736000000000n
  buffer.writeBigUInt64LE(filetime, 16)
  buffer.writeBigUInt64LE(BigInt(pathBytes.length), 24)
  pathBytes.copy(buffer, 28)
  const parsed = parseRecycleInfo(buffer)
  assert.ok(parsed)
  assert.equal(parsed.version, 2)
  assert.equal(parsed.originalPath, originalPath)
  assert.equal(parsed.deletedAt, '2026-12-17T01:02:03.000Z')
  assert.equal(parseRecycleInfo(Buffer.alloc(10)), null)
})
