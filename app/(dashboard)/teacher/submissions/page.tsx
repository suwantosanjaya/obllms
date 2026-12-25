import { redirect } from 'next/navigation'
import { getSessionUser } from '@/app/actions/userActions'
import { getSubmissionLinksSummary } from '@/app/actions/submissionSummaryActions'
import SubmissionLinksSummaryClient from '@/app/components/submissions/SubmissionLinksSummaryClient'
import { AlertCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

export default async function TeacherSubmissionsPage({
    searchParams,
}: {
    searchParams: Promise<{ courseId?: string; assessmentId?: string; view?: string; offline?: string }>
}) {
    const session = await getSessionUser()
    if (!session || !session.roles?.includes('teacher')) {
        redirect('/')
    }

    const params = await searchParams
    const res = await getSubmissionLinksSummary({ scope: 'teacher' })

    const initialView = params.view === 'matrix' ? 'matrix' : 'detail'

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Rangkuman Link Tugas</h1>
                <p className="text-muted-foreground mt-1">
                    Pantau seluruh tautan tugas yang dikirimkan mahasiswa per kelas dan per tugas, lengkap dengan status, nilai, dan ekspor Excel.
                </p>
            </div>

            {!res.success ? (
                <Card>
                    <CardContent className="py-12 text-center text-muted-foreground">
                        <AlertCircle className="h-8 w-8 mx-auto mb-2 text-red-500" />
                        <p className="text-sm">{res.error}</p>
                    </CardContent>
                </Card>
            ) : (
                <SubmissionLinksSummaryClient
                    courses={res.courses}
                    canGrade={true}
                    showInstructor={false}
                    initialCourseId={params.courseId}
                    initialAssessmentId={params.assessmentId}
                    initialView={initialView}
                    initialIncludeOffline={params.offline === '1'}
                />
            )}
        </div>
    )
}
