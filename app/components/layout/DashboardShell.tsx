'use client'

import { useEffect } from 'react'
import { Sidebar } from '@/app/components/layout/Sidebar'
import { Header } from '@/app/components/layout/Header'
import { ActiveDepartmentAlert } from '@/app/components/dashboard/ActiveDepartmentAlert'
import { useUserStore, type UserRole } from '@/lib/store/useUserStore'
import { cn } from '@/lib/utils'

export type DashboardSessionData = {
    userId: string
    userName: string
    roles: string[]
    activeRole: UserRole
    departments: { id: string; name: string; code: string }[]
    departmentRoles: {
        departmentId: string
        role: string
        department?: { id: string; name: string; code: string }
    }[]
    activeDepartmentId: string | null
    facultyName: string | null
}

export function DashboardShell({
    session,
    children,
}: {
    session: DashboardSessionData
    children: React.ReactNode
}) {
    const isSidebarCollapsed = useUserStore((s) => s.isSidebarCollapsed)
    const activeDepartmentId = useUserStore((s) => s.activeDepartmentId)
    const currentRole = session.activeRole

    // Keep Zustand synchronized as a UI cache from the authoritative server session.
    // Never redirect based on Zustand state.
    useEffect(() => {
        useUserStore.getState().hydrateFromSession(session)
    }, [session])

    const resolvedDepartmentId = activeDepartmentId ?? session.activeDepartmentId
    const activeDepartment = session.departments?.find((d) => d.id === resolvedDepartmentId)

    return (
        <div
            className={cn(
                'grid h-screen w-full bg-background transition-all duration-300 overflow-hidden',
                isSidebarCollapsed ? 'md:grid-cols-[64px_1fr]' : 'md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]'
            )}
        >
            <Sidebar />
            <div className="flex flex-col flex-1 overflow-hidden">
                <Header />
                <main className="flex-1 overflow-y-auto w-full p-4 lg:p-6 bg-muted/10">
                    {currentRole &&
                        ['qa', 'teacher', 'student', 'head_of_department'].includes(currentRole) && (
                            <ActiveDepartmentAlert department={activeDepartment} />
                        )}
                    {children}
                </main>
            </div>
        </div>
    )
}
