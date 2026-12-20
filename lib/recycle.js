import fs from 'node:fs/promises'
import path from 'node:path'

const FILETIME_EPOCH_DIFF = 116444736000000000n
const MAX_INFO_BYTES = 16 * 1024

/**
 * Normalize a path for case-insensitive/canonical comparison on the host platform.
 * @param {string} input
 * @param {NodeJS.Platform} platform
 */
export function normalizePathKey(input, platform = process.platform) {
  if (typeof input !== 'string' || input.length === 0) return ''
  if (platform === 'win32') {
    const withoutNamespace = input.replace(/^\\\\\?\\/, '').replace(/\//g, '\\')
    const normalized = path.win32.normalize(withoutNamespace)
    const trimmed = normalized.length > 3 ? normalized.replace(/\\+$/, '') : normalized
    return trimmed.toLowerCase()
  }
  return path.posix.resolve(input).replace(/\/+$/, '') || '/'
}

/**
 * Parse a Windows `$I...` recycle-bin metadata file.
 * Version 2 starts with an 8-byte version, original file size, FILETIME, and a
 * byte length before the UTF-16LE original path. Version 1 has no byte length.
 * @param {Buffer} buffer
 */
export function parseRecycleInfo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24) return null
  let version = buffer.readBigUInt64LE(0)
  if (version !== 1n && version !== 2n) {
    // Some Windows versions only advance the low 32-bit version field.
    version = BigInt(buffer.readUInt32LE(0))
  }
  if (version !== 1n && version !== 2n) return null

  let originalPath = ''
  if (version === 2n) {
    if (buffer.length < 28) return null
    const byteLength = Number(buffer.readBigUInt64LE(24))
    if (!Number.isFinite(byteLength) || byteLength <= 0) return null
    const available = Math.min(byteLength, buffer.length - 28)
    originalPath = buffer.subarray(28, 28 + available).toString('utf16le')
  } else {
    originalPath = buffer.subarray(24).toString('utf16le')
  }
  originalPath = originalPath.replace(/\0[\s\S]*$/, '').trim()
  if (originalPath.length === 0) return null

  let deletedAt = null
  try {
    const filetime = buffer.readBigUInt64LE(16)
    if (filetime > FILETIME_EPOCH_DIFF) {
      const ms = Number((filetime - FILETIME_EPOCH_DIFF) / 10000n)
      if (Number.isFinite(ms) && ms > 0 && ms < Date.now() + 86400000) {
        deletedAt = new Date(ms).toISOString()
      }
    }
  } catch {
    deletedAt = null
  }

  return { version: Number(version), originalPath, deletedAt }
}

/**
 * Read Windows recycle-bin metadata for every readable drive and SID. Metadata
 * only: original paths, deletion times, and whether the matching `$R` payload
 * still exists. Never opens or enumerates the deleted payload.
 * @param {{ platform?: NodeJS.Platform, drives?: string[] }} [options]
 */
export async function scanRecycleBin({ platform = process.platform, drives } = {}) {
  if (platform !== 'win32') return []
  const records = []
  const letters = Array.isArray(drives) && drives.length > 0
    ? [...new Set(drives.map(letter => String(letter).replace(/:.*$/, '').toUpperCase()).filter(letter => /^[A-Z]$/.test(letter)))]
    : [...'CDEFGHIJKLMNOPQRSTUVWXYZ']
  for (const letter of letters) {
    const recycleRoot = `${letter}:\\$Recycle.Bin`
    let sids
    try {
      const rootStat = await fs.stat(recycleRoot)
      if (!rootStat.isDirectory()) continue
      sids = await fs.readdir(recycleRoot, { withFileTypes: true })
    } catch {
      continue
    }
    for (const sid of sids) {
      if (!sid.isDirectory()) continue
      const sidDir = path.win32.join(recycleRoot, sid.name)
      let entries
      try {
        entries = await fs.readdir(sidDir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.startsWith('$I')) continue
        let handle
        try {
          handle = await fs.open(path.win32.join(sidDir, entry.name), 'r')
          const info = await handle.stat()
          if (info.size < 24 || info.size > MAX_INFO_BYTES) continue
          const buffer = Buffer.alloc(Number(info.size))
          await handle.read(buffer, 0, buffer.length, 0)
          const parsed = parseRecycleInfo(buffer)
          if (parsed === null) continue
          const itemName = `$R${entry.name.slice(2)}`
          let dataKind = 'missing'
          try {
            const dataStat = await fs.lstat(path.win32.join(sidDir, itemName))
            dataKind = dataStat.isDirectory() ? 'directory' : 'file'
          } catch {
            // The metadata file outlived its payload (or the payload is inaccessible).
          }
          records.push({
            ...parsed,
            key: normalizePathKey(parsed.originalPath, 'win32'),
            recycleDir: sidDir,
            itemName,
            dataKind,
          })
        } catch {
          // A metadata file can disappear between readdir and open, or be ACL-protected.
        } finally {
          if (handle !== undefined) await handle.close().catch(() => {})
        }
      }
    }
  }
  return records
}
