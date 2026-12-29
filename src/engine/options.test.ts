import { describe, expect, it } from 'vitest'
import { loadBank } from '@/content/bank'
import { buildSession } from './session'

const NOW = new Date('2026-12-29T20:00:00Z')
const bank = loadBank()
const field = bank.filter((i) => i.type === 'field_mcq')
const draw = (seed: number) =>
  buildSession(bank, new Map(), {
    size: field.length,
    now: NOW,
    theta: 0,
    answeredCount: 0,
    types: ['field_mcq'],
    seed,
  })
const stored = new Map(field.map((i) => [i.id, i]))

describe('option order in a session', () => {
  it('spreads the right answer over A–D (the bank stores it at A in 203 of 217)', () => {
    const counts = { A: 0, B: 0, C: 0, D: 0 }
    for (const seed of [1, 2, 3, 4]) for (const i of draw(seed)) counts[i.correct]++
    const total = Object.values(counts).reduce((a, b) => a + b)
    for (const n of Object.values(counts)) {
      expect(n / total).toBeGreaterThan(0.18)
      expect(n / total).toBeLessThan(0.32)
    }
  })

  it('keeps the right text right, the letters in order and the bank untouched', () => {
    const before = JSON.stringify(bank)
    for (const i of draw(7)) {
      const src = stored.get(i.id)!
      const text = (item: typeof i) => item.options.find((o) => o.key === item.correct)!.text
      expect(text(i)).toBe(text(src))
      expect(i.options.map((o) => o.key)).toEqual(src.options.map((o) => o.key))
      expect(i.options.map((o) => o.text).sort()).toEqual(src.options.map((o) => o.text).sort())
    }
    expect(JSON.stringify(bank)).toBe(before)
  })

  it('names the letters the reader sees in the explanation', () => {
    for (const i of draw(3)) {
      const src = stored.get(i.id)!
      const shown = new Map(i.options.map((o) => [o.text, o.key]))
      const want = src.rationale.replace(
        /\{([A-D])\}/g,
        (_, k) => shown.get(src.options.find((o) => o.key === k)!.text)!,
      )
      expect(i.rationale).toBe(want)
      expect(i.rationale).not.toMatch(/\{[A-D]\}/)
    }
  })

  it('leaves true / false / cannot say in their fixed order', () => {
    const verbal = buildSession(bank, new Map(), {
      size: 17, now: NOW, theta: 0, answeredCount: 0, types: ['reasoning_verbal'], seed: 5,
    })
    for (const i of verbal) expect(i).toEqual(bank.find((b) => b.id === i.id))
  })

  // Write {B}, not B, when an explanation points at an option; a bare letter would go stale.
  it('has no unmarked option letter in a field explanation', () => {
    const bare = field.filter((i) =>
      /(?<![\w{&])[B-D](?![\w}&])|\(A\)|(?<![\w{])A (is|and|matches|correctly|tracks|inverts|borrows|would)\b|(?<![\w{])A \(10/.test(
        i.rationale.replace(/A\/B test|Appendix C|CI\/CD/g, ''),
      ),
    )
    expect(bare.map((i) => i.id)).toEqual([])
  })
})
