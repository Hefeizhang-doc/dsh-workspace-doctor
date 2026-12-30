import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { DoctorError, DoctorService } from '../lib/doctor.js'
import { normalizePathKey } from '../lib/recycle.js'

// Minimal mirror of the DSH 0.4 shapes: a workspace names its default
// environment and has no `path`; the environment owns the directory resources.
class FakeEnvironmentStore04 {
  constructor() {
    this.entries = new Map()
    this.setResourcesCalls = 0
  }

  get(id) {
    return this.entries.get(id)
  }

  require(id) {
    const environment = this.get(id)
    if (environment === undefined) throw new Error(`EnvironmentUnknownError: ${id}`)
    return environment
  }

  mainDirectory(id) {
    return this.require(id).resources[0].path
  }

  async setResources(id, resources) {
    const current = this.require(id)
    if (!Array.isArray(resources) || resources.length === 0) throw new Error('EnvironmentResourcesInvalidError: empty')
    const keys = resources.map(resource => normalizePathKey(resource.path))
    if (new Set(keys).size !== keys.length) throw new Error('EnvironmentResourcesInvalidError: duplicate')
    const stored = new Set(current.resources.map(resource => normalizePathKey(resource.path)))
    for (const resource of resources) {
      if (resource.kind !== 'dir' || !path.isAbsolute(resource.path)) {
        throw new Error('EnvironmentResourcesInvalidError: invalid resource')
      }
      if (!stored.has(normalizePathKey(resource.path))) {
        const stat = await fs.stat(resource.path).catch(() => null)
        if (!stat || !stat.isDirectory()) throw new Error('EnvironmentResourcesInvalidError: not a directory')
      }
    }
    this.setResourcesCalls += 1
    const next = {
      ...current,
      resources: resources.map(resource => ({ kind: resource.kind, path: resource.path })),
      updatedAt: new Date().toISOString(),
    }
    this.entries.set(id, next)
    return next
  }
}

class FakeWorkspace04 {
  constructor(registry, id, environmentId, title, sessionIds) {
    this.registry = registry
    this.id = id
    this.defaultEnvironmentId = environmentId
    this.title = title
    this.sessionIds = [...sessionIds]
    this.createdAt = new Date().toISOString()
    this.updatedAt = this.createdAt
    this.mutateCalls = 0
  }

  get path() {
    throw new Error('DSH 0.4 Workspace entities do not expose path')
  }

  async mutate(change) {
    this.mutateCalls += 1
    const record = {
      defaultEnvironmentId: this.defaultEnvironmentId,
      title: this.title,
      sessionIds: [...this.sessionIds],
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
    const next = change(record)
    if (Object.hasOwn(next, 'path')) throw new Error('legacy workspace.path mutation on DSH 0.4')
    this.title = next.title
    this.sessionIds = [...next.sessionIds]
    this.updatedAt = new Date().toISOString()
    return next
  }

  async setTitle(title) {
    await this.mutate(record => ({ ...record, title }))
  }

  getSessionHeaders() {
    return this.sessionIds.map(sessionId => {
      const header = this.registry.headers.get(sessionId)
      if (header === undefined) throw new Error(`missing header ${sessionId}`)
      return header
    })
  }

  async attachSession(sessionId) {
    if (this.sessionIds.includes(sessionId)) return
    if (!this.registry.headers.has(sessionId)) throw new Error(`unknown session ${sessionId}`)
    this.sessionIds.unshift(sessionId)
    this.updatedAt = new Date().toISOString()
  }

  async detachSession(sessionId) {
    this.sessionIds = this.sessionIds.filter(id => id !== sessionId)
    this.updatedAt = new Date().toISOString()
  }
}

class FakeRegistry04 {
  constructor() {
    this.workspaces = new Map()
    this.headers = new Map()
    this.environments = new FakeEnvironmentStore04()
    this.next = 1
  }

  addWorkspace(workspacePath, title, sessionIds = [], extraResources = []) {
    const n = this.next++
    const id = `ws-${n}`
    const environmentId = `env-${n}`
    this.environments.entries.set(environmentId, {
      id: environmentId,
      resources: [{ kind: 'dir', path: workspacePath }, ...extraResources.map(resource => ({ ...resource }))],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    const workspace = new FakeWorkspace04(this, id, environmentId, title, sessionIds)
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

  async delete(id) {
    const workspace = this.workspaces.get(id)
    if (workspace === undefined) return false
    this.workspaces.delete(id)
    this.environments.entries.delete(workspace.defaultEnvironmentId)
    return true
  }

  async resolveByPath(targetPath) {
    const canonical = await fs.realpath(targetPath)
    for (const workspace of this.workspaces.values()) {
      const current = this.environments.mainDirectory(workspace.defaultEnvironmentId)
      if (normalizePathKey(current) === normalizePathKey(canonical)) return workspace
    }
    return undefined
  }
}

function attachFakeWorkingDirectoryRuntime(service) {
  const directories = new Map()
  const resumed = []
  const agents = {
    get() { return undefined },
    async resume({ resumeSessionId }) {
      resumed.push(resumeSessionId)
      return {
        agent: { session: { id: resumeSessionId } },
        async dispose() {},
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
  return { directories, resumed }
}

async function withTempDir(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-workspace-doctor-04-'))
  try {
    await run(directory)
  } finally {
    const entries = await fs.readdir(directory, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const entryPath = path.join(directory, entry.name)
      try {
        const real = await fs.realpath(entryPath)
        if (normalizePathKey(real) !== normalizePathKey(entryPath)) await fs.rmdir(entryPath)
      } catch {
        // A missing or ordinary path is handled by recursive cleanup below.
      }
    }
    await fs.rm(directory, { recursive: true, force: true }).catch(() => {})
  }
}

const silentLogger = { warn() {} }

test('DSH 0.4 scan and in-place relink use the default environment directory', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Old Project')
    const newPath = path.join(root, 'New Project')
    const extraPath = path.join(root, 'Extra')
    await fs.mkdir(oldPath)
    await fs.mkdir(extraPath)
    const registry = new FakeRegistry04()
    registry.addSession('session-1', oldPath)
    const workspace = registry.addWorkspace(oldPath, 'Old Project', ['session-1'], [{ kind: 'dir', path: extraPath }])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    const runtime = attachFakeWorkingDirectoryRuntime(service)

    const before = await service.scan()
    assert.equal(before.summary.healthy, 1)
    assert.equal(before.summary.issues, 0)
    assert.equal(normalizePathKey(before.workspaces[0].path), normalizePathKey(oldPath))

    await fs.rename(oldPath, newPath)
    const changed = await service.scan()
    assert.equal(changed.summary.changed, 1)
    assert.equal(changed.workspaces[0].status, 'changed')
    assert.equal(normalizePathKey(changed.workspaces[0].target.path), normalizePathKey(newPath))

    const preview = await service.previewRelink(workspace.id, newPath)
    assert.equal(preview.mode, 'inplace')
    assert.equal(preview.oldTitle, 'Old Project')
    assert.equal(preview.title, 'New Project')
    assert.equal(normalizePathKey(preview.oldPath), normalizePathKey(oldPath))

    const result = await service.relinkWorkspace(workspace.id, newPath)
    assert.equal(result.status, 'updated')
    assert.equal(result.mode, 'inplace')
    assert.equal(result.title, 'New Project')
    assert.equal(result.titleChanged, true)
    assert.equal(result.workspaceId, workspace.id)
    assert.equal(normalizePathKey(result.path), normalizePathKey(newPath))
    assert.equal(result.migratedWorkingDirs, 0)
    assert.deepEqual(result.failedSessions, [])

    const environment = registry.environments.get(workspace.defaultEnvironmentId)
    assert.equal(normalizePathKey(registry.environments.mainDirectory(workspace.defaultEnvironmentId)), normalizePathKey(newPath))
    assert.equal(environment.resources.length, 2)
    assert.equal(normalizePathKey(environment.resources[1].path), normalizePathKey(extraPath))
    assert.equal(registry.environments.setResourcesCalls, 1)
    assert.equal(workspace.title, 'New Project')
    assert.equal(workspace.mutateCalls, 1, 'only setTitle writes the workspace record')
    assert.deepEqual([...workspace.sessionIds], ['session-1'])
    assert.deepEqual(runtime.resumed, [], 'DSH 0.4 must not resume and dispose cold sessions')
    assert.equal(runtime.directories.get('session-1'), undefined)
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(newPath))

    const after = await service.scan()
    assert.equal(after.summary.healthy, 1)
    assert.equal(after.summary.issues, 0)
    assert.equal(normalizePathKey(after.workspaces[0].path), normalizePathKey(newPath))
    assert.equal(after.workspaces[0].title, 'New Project')
  })
})

test('DSH 0.4 relink merges a missing workspace into the workspace at the target directory', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Alpha')
    const targetPath = path.join(root, 'Alpha new')
    const extraPath = path.join(root, 'Extra')
    await fs.mkdir(oldPath)
    await fs.mkdir(targetPath)
    await fs.mkdir(extraPath)
    const registry = new FakeRegistry04()
    registry.addSession('old-session', oldPath)
    registry.addSession('target-session', targetPath)
    const oldWorkspace = registry.addWorkspace(oldPath, 'Alpha', ['old-session'])
    const target = registry.addWorkspace(targetPath, 'Alpha new', ['target-session'], [{ kind: 'dir', path: extraPath }])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    const runtime = attachFakeWorkingDirectoryRuntime(service)

    await service.scan()
    await fs.rm(oldPath, { recursive: true })

    const preview = await service.previewRelink(oldWorkspace.id, targetPath)
    assert.equal(preview.mode, 'merged')
    assert.equal(preview.existingWorkspace, true)
    assert.equal(preview.workspaceId, target.id)
    assert.equal(preview.title, 'Alpha new')

    const result = await service.relinkWorkspace(oldWorkspace.id, targetPath)
    assert.equal(result.status, 'updated')
    assert.equal(result.mode, 'merged')
    assert.equal(result.merged, true)
    assert.equal(result.workspaceId, target.id)
    assert.equal(result.title, 'Alpha new')
    assert.equal(normalizePathKey(result.path), normalizePathKey(targetPath))
    assert.equal(result.movedSessions, 1)
    assert.equal(result.migratedWorkingDirs, 0)
    assert.deepEqual(new Set(target.sessionIds), new Set(['target-session', 'old-session']))
    assert.equal(registry.list().length, 1)
    assert.equal(registry.environments.get(oldWorkspace.defaultEnvironmentId), undefined)
    assert.equal(registry.environments.get(target.defaultEnvironmentId).resources.length, 2)
    assert.deepEqual(runtime.resumed, [])
    assert.equal(runtime.directories.get('old-session'), undefined)
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(targetPath))
  })
})

test('DSH 0.4 duplicate environment resource is refused and the bridge is rolled back', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Old')
    const renamedPath = path.join(root, 'Renamed')
    const extraPath = path.join(root, 'Extra')
    await fs.mkdir(oldPath)
    await fs.mkdir(extraPath)
    const registry = new FakeRegistry04()
    const workspace = registry.addWorkspace(oldPath, 'Old', [], [{ kind: 'dir', path: extraPath }])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    await service.scan()
    await fs.rename(oldPath, renamedPath)

    await assert.rejects(() => service.relinkWorkspace(workspace.id, extraPath), (error) => {
      return error instanceof DoctorError && error.code === 'target-duplicate-resource'
    })
    assert.equal(normalizePathKey(registry.environments.mainDirectory(workspace.defaultEnvironmentId)), normalizePathKey(oldPath))
    assert.equal(registry.environments.get(workspace.defaultEnvironmentId).resources.length, 2)
    await assert.rejects(() => fs.stat(oldPath), (error) => error.code === 'ENOENT')
  })
})

test('DSH 0.4 detects a recreated empty directory and replaces it when relinking', async () => {
  await withTempDir(async (root) => {
    const oldPath = path.join(root, 'Recreated')
    const newPath = path.join(root, 'Moved Original')
    await fs.mkdir(oldPath)
    await fs.mkdir(newPath)
    const registry = new FakeRegistry04()
    registry.addSession('session-1', oldPath)
    const workspace = registry.addWorkspace(oldPath, 'Recreated', ['session-1'])
    // The current empty directory was created long after the workspace was
    // registered, while the real folder's birth time is close to registration.
    workspace.createdAt = new Date(Date.now() - 90_000).toISOString()
    workspace.updatedAt = workspace.createdAt
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })
    const runtime = attachFakeWorkingDirectoryRuntime(service)

    const scan = await service.scan()
    const item = scan.workspaces.find(entry => entry.workspaceId === workspace.id)
    assert.equal(item.status, 'changed')
    assert.equal(item.pathExists, true)
    assert.equal(normalizePathKey(item.target.path), normalizePathKey(newPath))
    assert.ok(item.target.reasons.includes('creation-time-match'))
    assert.equal(scan.summary.healthy, 0)
    assert.equal(scan.summary.changed, 1)

    const preview = await service.previewRelink(workspace.id, newPath)
    assert.equal(preview.mode, 'inplace')
    assert.equal(preview.title, 'Moved Original')

    const result = await service.relinkWorkspace(workspace.id, newPath)
    assert.equal(result.status, 'updated')
    assert.equal(result.mode, 'inplace')
    assert.equal(result.oldTitle, 'Recreated')
    assert.equal(result.title, 'Moved Original')
    assert.equal(result.titleChanged, true)
    assert.equal(normalizePathKey(result.path), normalizePathKey(newPath))
    assert.equal(normalizePathKey(registry.environments.mainDirectory(workspace.defaultEnvironmentId)), normalizePathKey(newPath))
    assert.deepEqual(runtime.resumed, [])
    assert.equal(runtime.directories.get('session-1'), undefined)
    assert.equal(normalizePathKey(await fs.realpath(oldPath)), normalizePathKey(newPath))
    const leftovers = (await fs.readdir(root)).filter(name => name.startsWith('.workspace-doctor-empty-'))
    assert.deepEqual(leftovers, [])

    const after = await service.scan()
    assert.equal(after.summary.healthy, 1)
    assert.equal(after.summary.issues, 0)
    assert.equal(normalizePathKey(after.workspaces[0].path), normalizePathKey(newPath))
    assert.equal(after.workspaces[0].title, 'Moved Original')
  })
})

test('DSH 0.4 cleanup removes a stale workspace and keeps its environment and sessions consistent', async () => {
  await withTempDir(async (root) => {
    const healthyPath = path.join(root, 'Healthy')
    const missingPath = path.join(root, 'Missing')
    await fs.mkdir(healthyPath)
    const registry = new FakeRegistry04()
    registry.addSession('s1', missingPath)
    const healthy = registry.addWorkspace(healthyPath, 'Healthy', [])
    const stale = registry.addWorkspace(missingPath, 'Missing', ['s1'])
    const service = new DoctorService({ registry, dataDir: path.join(root, '.doctor'), logger: silentLogger })

    await assert.rejects(() => service.removeWorkspace(healthy.id), (error) => {
      return error instanceof DoctorError && error.code === 'workspace-healthy' && error.status === 409
    })
    const result = await service.removeWorkspace(stale.id)
    assert.equal(result.status, 'removed')
    assert.equal(normalizePathKey(result.path), normalizePathKey(missingPath))
    assert.equal(registry.get(stale.id), undefined)
    assert.equal(registry.environments.get(stale.defaultEnvironmentId), undefined)
    assert.equal(registry.get(healthy.id), healthy)
    assert.ok(registry.headers.has('s1'))
  })
})
