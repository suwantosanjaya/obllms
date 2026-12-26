export function getHomePathForRole(role: string | null | undefined): string {
    if (!role) return '/'
    if (role === 'head_of_department') return '/qa/curriculum'
    if (role === 'dean') return '/dean/analytics'
    if (role === 'rector') return '/rector/analytics'
    return `/${role}`
}
