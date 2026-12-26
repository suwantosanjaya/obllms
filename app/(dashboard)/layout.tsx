import { redirect } from 'next/navigation'
import { getSessionUser } from '@/app/actions/userActions'
import { DashboardShell, type DashboardSessionData } from '@/app/components/layout/DashboardShell'
import type { UserRole } from '@/lib/store/useUserStore'

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const session = await getSessionUser()
    if (!session || !session.activeRole) {
        redirect('/')
    }

    const sessionData: DashboardSessionData = {
        userId: session.id,
        userName: session.name,
        roles: session.roles || [],
        activeRole: session.activeRole as UserRole,
        departments: (session.departments || []).map((d: { id: string; name: string; code: string }) => ({
            id: d.id,
            name: d.name,
            code: d.code,
        })),
        departmentRoles: (session.departmentRoles || []).map(
            (dr: {
                departmentId: string
                role: string
                department?: { id: string; name: string; code: string } | null
            }) => ({
                departmentId: dr.departmentId,
                role: dr.role,
                department: dr.department
                    ? {
                          id: dr.department.id,
                          name: dr.department.name,
                          code: dr.department.code,
                      }
                    : undefined,
            })
        ),
        activeDepartmentId: session.activeDepartmentId ?? null,
        facultyName: session.facultyName ?? null,
    }

    return <DashboardShell session={sessionData}>{children}</DashboardShell>
}
