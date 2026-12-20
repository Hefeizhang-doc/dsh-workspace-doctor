/**
 * Normalize whitespace/case and strip Windows-style copy suffixes. This is only
 * a heuristic input; exact file identity always takes precedence.
 * @param {string} name
 */
export function normalizeCopyName(name) {
  let value = String(name ?? '').normalize('NFKC').trim().toLocaleLowerCase()
  for (let index = 0; index < 4; index += 1) {
    const before = value
    value = value.replace(/\s*\(\d+\)\s*$/u, '').trim()
    value = value.replace(/\s*(?:[-_]\s*)?(?:副本|复制|copy|copie)(?:\s*\d+)?\s*$/u, '').trim()
    if (value === before) break
  }
  return value
}

function bigrams(value) {
  const chars = Array.from(value)
  if (chars.length < 2) return chars.length === 1 ? [chars[0]] : []
  const result = []
  for (let index = 0; index < chars.length - 1; index += 1) {
    result.push(chars[index] + chars[index + 1])
  }
  return result
}

/**
 * Sørensen-Dice similarity over character bigrams (or characters for 1-char names).
 * @param {string} left
 * @param {string} right
 */
export function diceSimilarity(left, right) {
  const a = Array.from(left)
  const b = Array.from(right)
  if (a.length === 0 || b.length === 0) return 0
  if (a.length === 1 || b.length === 1) return left === right ? 1 : 0
  const counts = new Map()
  for (const gram of bigrams(left)) counts.set(gram, (counts.get(gram) ?? 0) + 1)
  let overlap = 0
  for (const gram of bigrams(right)) {
    const remaining = counts.get(gram) ?? 0
    if (remaining > 0) {
      overlap += 1
      counts.set(gram, remaining - 1)
    }
  }
  return (2 * overlap) / (bigrams(left).length + bigrams(right).length)
}

/**
 * @param {string} oldName
 * @param {string} candidateName
 * @returns {{ score: number, kind: 'copy-rename' | 'case' | 'prefix' | 'fuzzy' | 'none' }}
 */
export function matchDirectoryName(oldName, candidateName) {
  const oldRaw = String(oldName ?? '').normalize('NFKC').trim().toLocaleLowerCase()
  const newRaw = String(candidateName ?? '').normalize('NFKC').trim().toLocaleLowerCase()
  const oldBase = normalizeCopyName(oldName)
  const newBase = normalizeCopyName(candidateName)
  if (oldBase.length === 0 || newBase.length === 0) return { score: 0, kind: 'none' }
  if (oldBase === newBase) {
    return oldRaw === newRaw
      ? { score: 0.96, kind: 'case' }
      : { score: 1, kind: 'copy-rename' }
  }
  if (oldBase.length >= 2 && newBase.length >= 2) {
    const shorter = oldBase.length <= newBase.length ? oldBase : newBase
    const longer = oldBase.length <= newBase.length ? newBase : oldBase
    if (longer.startsWith(shorter)) {
      const ratio = Array.from(shorter).length / Array.from(longer).length
      return { score: Math.min(0.85, 0.55 + ratio * 0.25), kind: 'prefix' }
    }
  }
  const score = diceSimilarity(oldBase, newBase)
  return score >= 0.35 ? { score: Math.min(0.8, score), kind: 'fuzzy' } : { score: 0, kind: 'none' }
}

/**
 * Jaccard similarity of two top-level name sets.
 * @param {readonly string[] | undefined} left
 * @param {readonly string[] | undefined} right
 */
export function setSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length === 0 || right.length === 0) return null
  const a = new Set(left)
  const b = new Set(right)
  let intersection = 0
  for (const value of a) if (b.has(value)) intersection += 1
  const union = a.size + b.size - intersection
  return union === 0 ? null : intersection / union
}
