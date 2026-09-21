import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { Building2, Circle, Code, Rocket } from 'lucide-react'

import { faIcon } from '@/components/ui/icon-map'

describe('faIcon', () => {
  it.each([
    ['fa-code', Code],
    ['fas fa-building', Building2],
    ['fa-solid fa-rocket', Rocket],
    ['  fab   fa-code  ', Code],
  ])('resolves %j', (name, icon) => {
    expect(faIcon(name)).toBe(icon)
  })

  it('falls back to a circle for empty or unknown names', () => {
    expect(faIcon(null)).toBe(Circle)
    expect(faIcon(undefined)).toBe(Circle)
    expect(faIcon('')).toBe(Circle)
    expect(faIcon('fas')).toBe(Circle)
    expect(faIcon('fas fa-not-a-real-icon')).toBe(Circle)
  })

  // Icon names live in data (lib/* definitions, seed rows), so a missing
  // mapping doesn't fail to compile — it silently renders the fallback circle.
  it('has a lucide mapping for every Font Awesome name used in source', () => {
    const root = path.resolve(__dirname, '../..')
    const selfPath = path.join(root, 'components/ui/icon-map.ts')
    const styleTokens = new Set(['fa-solid', 'fa-regular', 'fa-brands'])
    const used = new Set<string>()

    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx|js)$/.test(entry.name) && full !== selfPath) {
          for (const [name] of readFileSync(full, 'utf8').matchAll(/\bfa-[a-z0-9-]+/g)) {
            if (!styleTokens.has(name)) used.add(name)
          }
        }
      }
    }
    for (const dir of ['app', 'components', 'lib']) walk(path.join(root, dir))

    expect(used.size).toBeGreaterThan(0)
    expect([...used].filter((name) => faIcon(name) === Circle).sort()).toEqual([])
  })
})
