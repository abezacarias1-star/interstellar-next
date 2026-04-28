import { describe, it, expect } from 'vitest'

describe('test framework smoke test', () => {
  it('runs arithmetic correctly', () => {
    expect(1 + 1).toBe(2)
  })

  it('has jsdom environment available', () => {
    const div = document.createElement('div')
    div.textContent = 'hello'
    expect(div.textContent).toBe('hello')
  })

  it('resolves the @/ path alias', async () => {
    const mod = await import('@/tests/setup')
    expect(mod).toBeDefined()
  })
})
