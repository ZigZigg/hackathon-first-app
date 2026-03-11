import { describe, it, expect } from 'vitest'
import { filterNavItemsByRole, navItems } from './Sidebar'

describe('Sidebar nav item filtering', () => {
  it('ADMIN sees all nav items', () => {
    const items = filterNavItemsByRole('ADMIN')
    expect(items.length).toBe(navItems.length)
  })

  it('VIEWER sees only viewer-allowed items', () => {
    const items = filterNavItemsByRole('VIEWER')
    const hrefs = items.map((i) => i.href)
    expect(hrefs).toContain('/dashboard')
    expect(hrefs).toContain('/leave/my')
    expect(hrefs).toContain('/onboarding/tasks')
    expect(hrefs).toContain('/performance/reviews')
    expect(hrefs).not.toContain('/leave/approvals')
    expect(hrefs).not.toContain('/onboarding/manage')
    expect(hrefs).not.toContain('/performance/cycles')
  })

  it('MEMBER sees member-allowed items but not admin-only items', () => {
    const items = filterNavItemsByRole('MEMBER')
    const hrefs = items.map((i) => i.href)
    expect(hrefs).toContain('/dashboard')
    expect(hrefs).toContain('/leave/my')
    expect(hrefs).toContain('/leave/approvals')
    expect(hrefs).toContain('/onboarding/tasks')
    expect(hrefs).toContain('/performance/reviews')
    expect(hrefs).not.toContain('/onboarding/manage')
    expect(hrefs).not.toContain('/performance/cycles')
  })

  it('undefined role returns no items', () => {
    const items = filterNavItemsByRole(undefined)
    expect(items.length).toBe(0)
  })

  it('navItems has expected structure', () => {
    const dashboard = navItems.find((i) => i.href === '/dashboard')
    expect(dashboard).toBeDefined()
    expect(dashboard?.label).toBe('Dashboard')
    expect(dashboard?.roles).toContain('ADMIN')
    expect(dashboard?.roles).toContain('MEMBER')
    expect(dashboard?.roles).toContain('VIEWER')
  })
})
