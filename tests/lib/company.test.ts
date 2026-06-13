import { describe, it, expect } from 'vitest'

import {
  COMPANY_NAME_MAX,
  COMPANY_WEBSITE_MAX,
  MEMBER_TITLE_MAX,
  normalizeWebsite,
  validateCompanyInput,
} from '@/lib/company'

describe('normalizeWebsite', () => {
  it('prepends https:// to bare domains', () => {
    expect(normalizeWebsite('acme.com')).toBe('https://acme.com/')
  })

  it('keeps explicit http(s) schemes', () => {
    expect(normalizeWebsite('http://acme.com')).toBe('http://acme.com/')
    expect(normalizeWebsite('https://acme.com/careers')).toBe(
      'https://acme.com/careers',
    )
  })

  it('rejects non-http schemes', () => {
    expect(normalizeWebsite('javascript://alert(1)')).toBeNull()
    expect(normalizeWebsite('ftp://acme.com')).toBeNull()
  })

  it('rejects hostnames without a dot', () => {
    expect(normalizeWebsite('localhost')).toBeNull()
    expect(normalizeWebsite('acme')).toBeNull()
  })
})

describe('validateCompanyInput', () => {
  it('accepts a complete, valid submission', () => {
    const result = validateCompanyInput({
      name: '  Acme Aerospace  ',
      website: 'acme.com',
      title: ' Director of Recruiting ',
    })
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Acme Aerospace',
        website: 'https://acme.com/',
        title: 'Director of Recruiting',
      },
    })
  })

  it('requires a company name and names the failing field', () => {
    expect(validateCompanyInput({ name: '   ' }).ok).toBe(false)
    expect(validateCompanyInput({})).toMatchObject({
      ok: false,
      field: 'name',
      error: 'Company name is required.',
    })
  })

  it('checks website length after normalization (stored value is what counts)', () => {
    // 195 raw chars fit the cap, but +"https://" pushes the stored URL over.
    const raw = `${'a'.repeat(187)}.com/xxx` // 195 chars, no scheme
    expect(raw.length).toBeLessThanOrEqual(COMPANY_WEBSITE_MAX)
    expect(
      validateCompanyInput({ name: 'Acme', website: raw }),
    ).toMatchObject({ ok: false, field: 'website' })
  })

  it('treats website and title as optional', () => {
    const result = validateCompanyInput({ name: 'Acme' })
    expect(result).toEqual({
      ok: true,
      value: { name: 'Acme', website: null, title: '' },
    })
  })

  it('rejects invalid websites instead of silently dropping them', () => {
    const result = validateCompanyInput({ name: 'Acme', website: 'not a url' })
    expect(result.ok).toBe(false)
  })

  it('enforces length limits', () => {
    expect(
      validateCompanyInput({ name: 'x'.repeat(COMPANY_NAME_MAX + 1) }).ok,
    ).toBe(false)
    expect(
      validateCompanyInput({
        name: 'Acme',
        website: `https://acme.com/${'x'.repeat(COMPANY_WEBSITE_MAX)}`,
      }).ok,
    ).toBe(false)
    expect(
      validateCompanyInput({
        name: 'Acme',
        title: 'x'.repeat(MEMBER_TITLE_MAX + 1),
      }).ok,
    ).toBe(false)
  })

  it('tolerates non-string junk without throwing', () => {
    const result = validateCompanyInput({
      name: 42,
      website: { evil: true },
      title: null,
    })
    expect(result).toMatchObject({ ok: false })
  })
})
