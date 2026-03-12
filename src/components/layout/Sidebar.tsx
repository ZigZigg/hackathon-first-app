'use client'

import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  ListTodo,
  Users,
  Star,
  BarChart3,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  roles: string[]
}

export const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MEMBER', 'VIEWER'] },
  { href: '/leave/my', label: 'My Leaves', icon: CalendarDays, roles: ['VIEWER', 'MEMBER', 'ADMIN'] },
  { href: '/leave/calendar', label: 'Team Calendar', icon: CalendarDays, roles: ['MEMBER', 'ADMIN'] },
  { href: '/leave/approvals', label: 'Approvals', icon: CheckSquare, roles: ['MEMBER', 'ADMIN'] },
  { href: '/onboarding/tasks', label: 'My Tasks', icon: ListTodo, roles: ['VIEWER', 'MEMBER', 'ADMIN'] },
  { href: '/onboarding/manage', label: 'Onboarding Manage', icon: Users, roles: ['ADMIN'] },
  { href: '/performance/reviews', label: 'My Reviews', icon: Star, roles: ['VIEWER', 'MEMBER', 'ADMIN'] },
  { href: '/performance/cycles', label: 'Review Cycles', icon: BarChart3, roles: ['ADMIN'] },
]

export function filterNavItemsByRole(role: string | undefined): NavItem[] {
  if (!role) return []
  return navItems.filter((item) => item.roles.includes(role))
}

export function Sidebar() {
  const { data: session } = useSession()
  const pathname = usePathname()

  const role = (session?.user as { role?: string } | undefined)?.role
  const visibleItems = filterNavItemsByRole(role)

  return (
    <aside className="flex h-screen w-64 flex-shrink-0 flex-col bg-gray-900 text-white">
      {/* Company name */}
      <div className="flex items-center px-6 py-5 border-b border-gray-700">
        <span className="text-lg font-bold tracking-tight">HR Portal</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              )}
            >
              <Icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* User info + logout */}
      <div className="border-t border-gray-700 px-4 py-4 space-y-3">
        {session?.user && (
          <div className="text-sm">
            <p className="font-medium text-white truncate">{session.user.name ?? session.user.email}</p>
            <p className="text-gray-400 text-xs mt-0.5">{role ?? 'VIEWER'}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void signOut({ callbackUrl: '/auth/signin' })}
          className="w-full justify-start text-gray-400 hover:text-white hover:bg-gray-800"
        >
          <LogOut className="size-4 mr-2" />
          Sign out
        </Button>
      </div>
    </aside>
  )
}
