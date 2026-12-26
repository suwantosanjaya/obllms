import { redirect } from 'next/navigation'
import { getSessionUser } from '@/app/actions/userActions'
import { getHomePathForRole } from '@/lib/authRouting'
import { LoginPageClient } from '@/app/components/auth/LoginPageClient'

export default async function Home() {
    const session = await getSessionUser()
    if (session?.activeRole) {
        redirect(getHomePathForRole(session.activeRole))
    }

    return <LoginPageClient />
}
