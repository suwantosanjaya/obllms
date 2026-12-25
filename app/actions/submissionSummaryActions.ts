'use server'

import prisma from '@/lib/db'
import { getSessionUser } from '@/app/actions/userActions'

export type SummaryScope = 'teacher' | 'qa'

export type SummaryStudent = {
    id: string
    name: string
    email: string
    nim: string | null
    angkatan: number | null
}

export type SummaryCloScore = {
    cloId: string
    score: number
    clo: {
        id: string
        code: string
        description: string
    }
}

export type SummarySubmissionHistory = {
    id: string
    content: string | null
    attachments: string[]
    feedback: string | null
    rejectedAt: string
}

export type SummarySubmission = {
    id: string
    assessmentId: string
    studentId: string
    content: string | null
    attachments: string[]
    score: number | null
    feedback: string | null
    status: string
    submittedAt: string
    cloScores: SummaryCloScore[]
    history: SummarySubmissionHistory[]
}

export type SummaryAssessmentClo = {
    cloId: string
    weight: number
    clo: {
        id: string
        code: string
        description: string
    }
}

export type SummaryAssessment = {
    id: string
    courseId: string
    title: string
    description: string | null
    type: string
    format: string
    isPublished: boolean
    dueDate: string | null
    maxScore: number
    assessmentClos: SummaryAssessmentClo[]
    submissions: SummarySubmission[]
}

export type SummaryCourse = {
    id: string
    subjectId: string
    subjectCode: string
    subjectTitle: string
    semester: string
    academicYear: string
    classCode: string | null
    schedule: string | null
    instructorId: string
    instructorName: string
    students: SummaryStudent[]
    assessments: SummaryAssessment[]
}

const QA_ALLOWED_ROLES = ['qa', 'head_of_department', 'dean', 'rector', 'admin', 'super_admin']

export async function getSubmissionLinksSummary(options: {
    scope: SummaryScope
}): Promise<{ success: true; courses: SummaryCourse[] } | { success: false; error: string }> {
    try {
        const session = await getSessionUser()
        if (!session) {
            return { success: false, error: 'Sesi tidak ditemukan. Silakan login kembali.' }
        }

        const whereClause: Record<string, unknown> = {}

        if (options.scope === 'teacher') {
            if (!session.roles?.includes('teacher')) {
                return { success: false, error: 'Akses ditolak. Hanya dosen yang dapat membuka halaman ini.' }
            }
            whereClause.instructorId = session.id
            if (session.activeDepartmentId) {
                whereClause.departmentId = session.activeDepartmentId
            }
        } else {
            const hasQaAccess = session.roles?.some((r: string) => QA_ALLOWED_ROLES.includes(r))
            if (!hasQaAccess) {
                return { success: false, error: 'Akses ditolak. Anda tidak memiliki hak akses audit.' }
            }
            if (session.activeDepartmentId) {
                whereClause.departmentId = session.activeDepartmentId
            }
        }

        const rawCourses = await prisma.course.findMany({
            where: whereClause,
            include: {
                subject: {
                    select: {
                        id: true,
                        code: true,
                        title: true,
                    },
                },
                instructor: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                enrollments: {
                    where: {
                        status: { not: 'pending' },
                    },
                    include: {
                        student: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                studentProfile: {
                                    select: {
                                        nim: true,
                                        angkatan: true,
                                    },
                                },
                            },
                        },
                    },
                },
                assessments: {
                    orderBy: [{ dueDate: 'asc' }, { title: 'asc' }],
                    include: {
                        assessmentClos: {
                            include: {
                                clo: {
                                    select: {
                                        id: true,
                                        code: true,
                                        description: true,
                                    },
                                },
                            },
                        },
                        submissions: {
                            include: {
                                cloScores: {
                                    include: {
                                        clo: {
                                            select: {
                                                id: true,
                                                code: true,
                                                description: true,
                                            },
                                        },
                                    },
                                },
                                SubmissionHistory: {
                                    orderBy: { rejectedAt: 'desc' },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: [{ academicYear: 'desc' }, { semester: 'desc' }, { createdAt: 'desc' }],
        })

        const courses: SummaryCourse[] = rawCourses.map((course) => {
            const students: SummaryStudent[] = course.enrollments
                .map((enr) => ({
                    id: enr.student.id,
                    name: enr.student.name,
                    email: enr.student.email,
                    nim: enr.student.studentProfile?.nim ?? null,
                    angkatan: enr.student.studentProfile?.angkatan ?? null,
                }))
                .sort((a, b) => {
                    if (a.nim && b.nim) return a.nim.localeCompare(b.nim)
                    if (a.nim) return -1
                    if (b.nim) return 1
                    return a.name.localeCompare(b.name)
                })

            const assessments: SummaryAssessment[] = course.assessments.map((assessment) => ({
                id: assessment.id,
                courseId: assessment.courseId,
                title: assessment.title,
                description: assessment.description ?? null,
                type: assessment.type,
                format: assessment.format,
                isPublished: assessment.isPublished,
                dueDate: assessment.dueDate ? assessment.dueDate.toISOString() : null,
                maxScore: assessment.maxScore,
                assessmentClos: assessment.assessmentClos.map((ac) => ({
                    cloId: ac.cloId,
                    weight: ac.weight,
                    clo: ac.clo,
                })),
                submissions: assessment.submissions.map((sub) => ({
                    id: sub.id,
                    assessmentId: sub.assessmentId,
                    studentId: sub.studentId,
                    content: sub.content,
                    attachments: Array.isArray(sub.attachments) ? sub.attachments : [],
                    score: sub.score,
                    feedback: sub.feedback,
                    status: sub.status,
                    submittedAt: sub.submittedAt.toISOString(),
                    cloScores: sub.cloScores.map((cs) => ({
                        cloId: cs.cloId,
                        score: cs.score,
                        clo: cs.clo,
                    })),
                    history: sub.SubmissionHistory.map((h) => ({
                        id: h.id,
                        content: h.content,
                        attachments: Array.isArray(h.attachments) ? h.attachments : [],
                        feedback: h.feedback,
                        rejectedAt: h.rejectedAt.toISOString(),
                    })),
                })),
            }))

            return {
                id: course.id,
                subjectId: course.subject.id,
                subjectCode: course.subject.code,
                subjectTitle: course.subject.title,
                semester: course.semester,
                academicYear: course.academicYear,
                classCode: course.classCode,
                schedule: course.schedule,
                instructorId: course.instructor.id,
                instructorName: course.instructor.name,
                students,
                assessments,
            }
        })

        return { success: true, courses }
    } catch (error: unknown) {
        return { success: false, error: (error as Error).message || 'Gagal memuat rangkuman link tugas.' }
    }
}
