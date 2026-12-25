import { redirect } from 'next/navigation'
import { getSessionUser } from '@/app/actions/userActions'
import { getSubmissionLinksSummary } from '@/app/actions/submissionSummaryActions'
import SubmissionLinksSummaryClient from '@/app/components/submissions/SubmissionLinksSummaryClient'
import { AlertCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

const ALLOWED_ROLES = ['qa', 'head_of_department', 'dean', 'rector', 'admin', 'super_admin']

export default async function QASubmissionsPage({
    searchParams,
}: {
    searchParams: Promise<{ courseId?: string; assessmentId?: string; view?: string; offline?: string }>
}) {
    const session = await getSessionUser()
    if (!session || !session.roles?.some((r: string) => ALLOWED_ROLES.includes(r))) {
        redirect('/')
    }

    const params = await searchParams
    const res = await getSubmissionLinksSummary({ scope: 'qa' })

    const initialView = params.view === 'matrix' ? 'matrix' : 'detail'

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Arsip Link Tugas Mahasiswa</h1>
                <p className="text-muted-foreground mt-1">
                    Mode tinjauan (read-only) seluruh tautan pengumpulan tugas mahasiswa per kelas dan per tugas untuk kebutuhan audit dan akreditasi.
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
                    canGrade={false}
                    showInstructor={true}
                    initialCourseId={params.courseId}
                    initialAssessmentId={params.assessmentId}
                    initialView={initialView}
                    initialIncludeOffline={params.offline === '1'}
                />
            )}
        </div>
    )
}
