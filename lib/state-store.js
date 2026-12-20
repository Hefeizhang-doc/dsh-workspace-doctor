import fs from 'node:fs/promises'
import path from 'node:path'

const EMPTY_STATE = () => ({ version: 1, snapshots: {}, bridges: [] })

export class StateStore {
  /**
   * @param {string} dataDir
   * @param {{ warn?: (...args: unknown[]) => void }} [logger]
   */
  constructor(dataDir, logger = console) {
    this.dataDir = dataDir
    this.file = path.join(dataDir, 'state.json')
    this.logger = logger
  }

  async load() {
    try {
      const parsed = JSON.parse(await fs.readFile(this.file, 'utf8'))
      if (parsed === null || typeof parsed !== 'object' || parsed.version !== 1
        || parsed.snapshots === null || typeof parsed.snapshots !== 'object'
        || !Array.isArray(parsed.bridges)) {
        throw new Error('unexpected state shape')
      }
      return { version: 1, snapshots: { ...parsed.snapshots }, bridges: [...parsed.bridges] }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        this.logger.warn?.(`[workspace-doctor] state reset after unreadable file: ${String(error)}`)
        try {
          const backup = `${this.file}.corrupt-${Date.now()}`
          await fs.rename(this.file, backup)
        } catch {
          // Read-only or concurrently removed: continue with a clean in-memory state.
        }
      }
      return EMPTY_STATE()
    }
  }

  /**
   * @param {{ version: number, snapshots: Record<string, unknown>, bridges: unknown[] }} state
   */
  async save(state) {
    await fs.mkdir(this.dataDir, { recursive: true })
    const temporary = `${this.file}.tmp-${process.pid}-${Date.now()}`
    await fs.writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    try {
      await fs.rename(temporary, this.file)
    } catch (error) {
      await fs.rm(temporary, { force: true }).catch(() => {})
      throw error
    }
  }
}
