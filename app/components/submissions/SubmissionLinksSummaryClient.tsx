'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import {
    BookOpen,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    Grid3X3,
    History,
    Link2,
    List,
    Pencil,
    Search,
    Sparkles,
    Users,
    AlertCircle,
    AlertTriangle,
} from 'lucide-react'
import type {
    SummaryCloScore,
    SummaryCourse,
    SummarySubmission,
} from '@/app/actions/submissionSummaryActions'
import {
    buildCopyLinksText,
    extractSubmissionLinks,
    formatScoreShort,
    getSubmissionTimingStatus,
    type SubmissionLinkKind,
} from '@/lib/submissionLinks'
import { formatDateTime, getLateDuration, stripHtml } from '@/lib/utils'
import { GradeSubmissionDialog } from '@/app/components/dosen/GradeSubmissionDialog'
import { TeacherSubmitForStudentDialog } from '@/app/components/dosen/TeacherSubmitForStudentDialog'
import { ExportSubmissionLinksButton } from '@/app/components/submissions/ExportSubmissionLinksButton'
import { AssessmentDescriptionSheet } from '@/app/components/submissions/AssessmentDescriptionSheet'
import {
    MatrixQuickGradeCell,
    isSingleCloInlineEligible,
} from '@/app/components/submissions/MatrixQuickGradeCell'
import { useToast } from '@/hooks/use-toast'

type ViewMode = 'detail' | 'matrix'
type StatusFilter = 'all' | 'submitted' | 'ontime' | 'late' | 'missing' | 'ungraded' | 'graded'
type SortOption = 'nim_asc' | 'name_asc' | 'submitted_desc' | 'submitted_asc' | 'status'

const LINK_BADGE_STYLES: Record<SubmissionLinkKind, string> = {
    gdrive: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    gdocs: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
    gsheets: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800',
    gslides: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    github: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    youtube: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
    canva: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
    figma: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800',
    notion: 'bg-stone-100 text-stone-800 border-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700',
    onedrive: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
    dropbox: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
    pdf: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
    web: 'bg-muted text-foreground border-border',
}

function getPeriodKey(c: SummaryCourse) {
    return `${c.academicYear}||${c.semester}`
}

function getPeriodLabel(periodKey: string) {
    const [academicYear, semester] = periodKey.split('||')
    return `${semester} ${academicYear}`
}

export default function SubmissionLinksSummaryClient({
    courses,
    canGrade,
    showInstructor = false,
    initialCourseId,
    initialAssessmentId,
    initialView = 'detail',
    initialIncludeOffline = false,
}: {
    courses: SummaryCourse[]
    canGrade: boolean
    showInstructor?: boolean
    initialCourseId?: string
    initialAssessmentId?: string
    initialView?: ViewMode
    initialIncludeOffline?: boolean
}) {
    const { toast } = useToast()

    const initialCourse = useMemo(() => {
        if (initialCourseId) {
            const matched = courses.find((c) => c.id === initialCourseId)
            if (matched) return matched
        }
        return courses[0] ?? null
    }, [courses, initialCourseId])

    const [viewMode, setViewMode] = useState<ViewMode>(initialView)
    const [selectedPeriod, setSelectedPeriod] = useState<string>(
        initialCourse ? getPeriodKey(initialCourse) : 'all'
    )
    const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
        initialCourse ? initialCourse.subjectId : 'all'
    )
    const [selectedCourseId, setSelectedCourseId] = useState<string>(
        initialCourse ? initialCourse.id : ''
    )
    const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(
        initialAssessmentId || ''
    )
    const [includeOffline, setIncludeOffline] = useState(initialIncludeOffline)
    const [searchQuery, setSearchQuery] = useState('')
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
    const [sortBy, setSortBy] = useState<SortOption>('nim_asc')
    const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
    const [matrixOnlyUngraded, setMatrixOnlyUngraded] = useState(false)
    const [activeInlineCell, setActiveInlineCell] = useState<{
        studentId: string
        assessmentId: string
    } | null>(null)
    const [inlineOverrides, setInlineOverrides] = useState<
        Record<string, { baseScore: number | null; score: number; cloScores: SummaryCloScore[] }>
    >({})

    const getEffectiveGrade = (
        assessmentId: string,
        studentId: string,
        sub: SummarySubmission | null
    ): { score: number | null; cloScores: SummaryCloScore[] } => {
        const key = `${assessmentId}:${studentId}`
        const override = inlineOverrides[key]
        const serverScore = sub?.score ?? null
        if (override && override.baseScore === serverScore) {
            return { score: override.score, cloScores: override.cloScores }
        }
        return { score: serverScore, cloScores: sub?.cloScores ?? [] }
    }

    const periods = useMemo(() => {
        const set = new Set(courses.map(getPeriodKey))
        return Array.from(set)
    }, [courses])

    const coursesInPeriod = useMemo(() => {
        if (selectedPeriod === 'all') return courses
        return courses.filter((c) => getPeriodKey(c) === selectedPeriod)
    }, [courses, selectedPeriod])

    const subjects = useMemo(() => {
        const map = new Map<string, { id: string; code: string; title: string }>()
        for (const c of coursesInPeriod) {
            if (!map.has(c.subjectId)) {
                map.set(c.subjectId, { id: c.subjectId, code: c.subjectCode, title: c.subjectTitle })
            }
        }
        return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code))
    }, [coursesInPeriod])

    const effectiveSubjectId = useMemo(() => {
        if (selectedSubjectId !== 'all' && !subjects.some((s) => s.id === selectedSubjectId)) {
            return 'all'
        }
        return selectedSubjectId
    }, [subjects, selectedSubjectId])

    const availableCourses = useMemo(() => {
        if (effectiveSubjectId === 'all') return coursesInPeriod
        return coursesInPeriod.filter((c) => c.subjectId === effectiveSubjectId)
    }, [coursesInPeriod, effectiveSubjectId])

    const effectiveCourseId = useMemo(() => {
        if (availableCourses.length === 0) return ''
        if (availableCourses.some((c) => c.id === selectedCourseId)) {
            return selectedCourseId
        }
        return availableCourses[0].id
    }, [availableCourses, selectedCourseId])

    const selectedCourse = useMemo(
        () => courses.find((c) => c.id === effectiveCourseId) ?? null,
        [courses, effectiveCourseId]
    )

    const normalizeFormat = (format: string | null | undefined) =>
        (format || '').trim().toLowerCase()

    const offlineAssessmentsCount = useMemo(() => {
        if (!selectedCourse) return 0
        return selectedCourse.assessments.filter((a) => normalizeFormat(a.format) === 'offline').length
    }, [selectedCourse])

    const visibleAssessments = useMemo(() => {
        if (!selectedCourse) return []
        return selectedCourse.assessments.filter((a) => {
            const fmt = normalizeFormat(a.format)
            if (fmt === 'quiz') return false
            if (!includeOffline && fmt === 'offline') return false
            return true
        })
    }, [selectedCourse, includeOffline])

    const effectiveAssessmentId = useMemo(() => {
        if (visibleAssessments.length === 0) return ''
        if (visibleAssessments.some((a) => a.id === selectedAssessmentId)) {
            return selectedAssessmentId
        }
        return visibleAssessments[0].id
    }, [visibleAssessments, selectedAssessmentId])

    const selectedAssessment = useMemo(
        () => visibleAssessments.find((a) => a.id === effectiveAssessmentId) ?? null,
        [visibleAssessments, effectiveAssessmentId]
    )

    const pushHistoryState = useCallback(
        (next: {
            view?: ViewMode
            courseId?: string
            assessmentId?: string
            offline?: boolean
        }) => {
            if (typeof window === 'undefined') return
            const url = new URL(window.location.href)
            const nextView = next.view ?? viewMode
            const nextCourseId = next.courseId !== undefined ? next.courseId : effectiveCourseId
            const nextAssessmentId =
                next.assessmentId !== undefined ? next.assessmentId : effectiveAssessmentId
            const nextOffline = next.offline !== undefined ? next.offline : includeOffline

            url.searchParams.set('view', nextView)
            if (nextCourseId) url.searchParams.set('courseId', nextCourseId)
            else url.searchParams.delete('courseId')

            if (nextView === 'detail' && nextAssessmentId) {
                url.searchParams.set('assessmentId', nextAssessmentId)
            } else {
                url.searchParams.delete('assessmentId')
            }

            if (nextOffline) url.searchParams.set('offline', '1')
            else url.searchParams.delete('offline')

            const nextHref = `${url.pathname}${url.search}${url.hash}`
            const currentHref = `${window.location.pathname}${window.location.search}${window.location.hash}`
            if (nextHref !== currentHref) {
                window.history.pushState(null, '', nextHref)
            }
        },
        [viewMode, effectiveCourseId, effectiveAssessmentId, includeOffline]
    )

    // Restore client view & filters when user clicks browser Back / Forward
    useEffect(() => {
        const handlePopState = () => {
            const params = new URLSearchParams(window.location.search)
            const viewParam = params.get('view') === 'matrix' ? 'matrix' : 'detail'
            const courseParam = params.get('courseId')
            const assessmentParam = params.get('assessmentId')
            const offlineParam = params.get('offline') === '1'

            setViewMode(viewParam)
            setIncludeOffline(offlineParam)
            setActiveInlineCell(null)

            if (courseParam) {
                const matchedCourse = courses.find((c) => c.id === courseParam)
                if (matchedCourse) {
                    setSelectedPeriod(getPeriodKey(matchedCourse))
                    setSelectedSubjectId(matchedCourse.subjectId)
                    setSelectedCourseId(matchedCourse.id)
                }
            }
            if (assessmentParam) {
                setSelectedAssessmentId(assessmentParam)
            }
        }

        window.addEventListener('popstate', handlePopState)
        return () => window.removeEventListener('popstate', handlePopState)
    }, [courses])

    const handleViewModeChange = (nextView: ViewMode) => {
        setViewMode(nextView)
        setActiveInlineCell(null)
        pushHistoryState({ view: nextView })
    }

    const handlePeriodChange = (nextPeriod: string) => {
        setSelectedPeriod(nextPeriod)
        const nextCourses =
            nextPeriod === 'all' ? courses : courses.filter((c) => getPeriodKey(c) === nextPeriod)
        const nextCourse = nextCourses[0]
        if (nextCourse) {
            setSelectedSubjectId('all')
            setSelectedCourseId(nextCourse.id)
            pushHistoryState({ courseId: nextCourse.id, assessmentId: '' })
        }
    }

    const handleSubjectChange = (nextSubjectId: string) => {
        setSelectedSubjectId(nextSubjectId)
        const nextCourses =
            nextSubjectId === 'all'
                ? coursesInPeriod
                : coursesInPeriod.filter((c) => c.subjectId === nextSubjectId)
        const nextCourse = nextCourses.find((c) => c.id === effectiveCourseId) ?? nextCourses[0]
        if (nextCourse) {
            setSelectedCourseId(nextCourse.id)
            pushHistoryState({ courseId: nextCourse.id, assessmentId: '' })
        }
    }

    const handleCourseChange = (nextCourseId: string) => {
        setSelectedCourseId(nextCourseId)
        setActiveInlineCell(null)
        pushHistoryState({ courseId: nextCourseId, assessmentId: '' })
    }

    const handleAssessmentChange = (nextAssessmentId: string) => {
        setSelectedAssessmentId(nextAssessmentId)
        pushHistoryState({ view: 'detail', assessmentId: nextAssessmentId })
    }

    const handleOpenAssessmentDetail = (assessmentId: string) => {
        setSelectedAssessmentId(assessmentId)
        setViewMode('detail')
        setActiveInlineCell(null)
        pushHistoryState({ view: 'detail', assessmentId })
    }

    const handleToggleIncludeOffline = (checked: boolean) => {
        setIncludeOffline(checked)
        pushHistoryState({ offline: checked })
        if (!selectedCourse) return
        if (checked) {
            if (offlineAssessmentsCount === 0) {
                toast({
                    title: 'Tidak ada tugas Offline/Lisan',
                    description: `Kelas ${selectedCourse.classCode || 'ini'} belum memiliki tugas berformat Offline/Lisan.`,
                })
            } else {
                toast({
                    title: `${offlineAssessmentsCount} tugas Offline/Lisan ditampilkan`,
                    description:
                        viewMode === 'matrix'
                            ? 'Kolom tugas sudah ditambahkan ke tabel matriks (geser ke kanan jika tertutup).'
                            : 'Tugas sudah ditambahkan ke daftar dropdown Tugas.',
                })
            }
        }
    }

    const handleCopySingle = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url)
            setCopiedUrl(url)
            toast({ title: 'Link disalin', description: url })
            setTimeout(() => setCopiedUrl((prev) => (prev === url ? null : prev)), 1500)
        } catch {
            toast({ title: 'Gagal menyalin link', variant: 'destructive' })
        }
    }

    // DETAIL VIEW DATA
    const detailRowsAll = useMemo(() => {
        if (!selectedCourse || !selectedAssessment) return []
        const subMap = new Map<string, SummarySubmission>()
        for (const sub of selectedAssessment.submissions) {
            subMap.set(sub.studentId, sub)
        }
        return selectedCourse.students.map((student) => {
            const submission = subMap.get(student.id) ?? null
            const extracted = extractSubmissionLinks(submission)
            const timing = getSubmissionTimingStatus(submission, selectedAssessment.dueDate)
            const isGraded = submission !== null && submission.score !== null && submission.score !== undefined
            return { student, submission, extracted, timing, isGraded }
        })
    }, [selectedCourse, selectedAssessment])

    const detailFilteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        const filtered = detailRowsAll.filter((row) => {
            if (statusFilter === 'submitted' && !row.submission) return false
            if (statusFilter === 'ontime' && row.timing !== 'ontime') return false
            if (statusFilter === 'late' && row.timing !== 'late') return false
            if (statusFilter === 'missing' && row.timing !== 'missing') return false
            if (statusFilter === 'ungraded' && (!row.submission || row.isGraded)) return false
            if (statusFilter === 'graded' && !row.isGraded) return false

            if (q) {
                const matchName = row.student.name.toLowerCase().includes(q)
                const matchNim = (row.student.nim || '').toLowerCase().includes(q)
                const matchEmail = row.student.email.toLowerCase().includes(q)
                const matchUrl = row.extracted.links.some(
                    (l) => l.url.toLowerCase().includes(q) || l.label.toLowerCase().includes(q)
                )
                if (!matchName && !matchNim && !matchEmail && !matchUrl) return false
            }
            return true
        })

        return [...filtered].sort((a, b) => {
            if (sortBy === 'name_asc') return a.student.name.localeCompare(b.student.name)
            if (sortBy === 'submitted_desc') {
                const ta = a.submission ? new Date(a.submission.submittedAt).getTime() : 0
                const tb = b.submission ? new Date(b.submission.submittedAt).getTime() : 0
                return tb - ta
            }
            if (sortBy === 'submitted_asc') {
                const ta = a.submission ? new Date(a.submission.submittedAt).getTime() : Number.MAX_SAFE_INTEGER
                const tb = b.submission ? new Date(b.submission.submittedAt).getTime() : Number.MAX_SAFE_INTEGER
                return ta - tb
            }
            if (sortBy === 'status') {
                const order = { ontime: 0, late: 1, missing: 2 }
                return order[a.timing] - order[b.timing]
            }
            if (a.student.nim && b.student.nim) return a.student.nim.localeCompare(b.student.nim)
            if (a.student.nim) return -1
            if (b.student.nim) return 1
            return a.student.name.localeCompare(b.student.name)
        })
    }, [detailRowsAll, searchQuery, statusFilter, sortBy])

    // MATRIX VIEW DATA
    const getAssessmentUngradedCount = useMemo(() => {
        return (a: SummaryCourse['assessments'][number]) => {
            if (!selectedCourse) return 0
            const isOffline = normalizeFormat(a.format) === 'offline'
            return selectedCourse.students.filter((st) => {
                const sub = a.submissions.find((s) => s.studentId === st.id) ?? null
                if (!sub && !isOffline) return false
                const key = `${a.id}:${st.id}`
                const override = inlineOverrides[key]
                const serverScore = sub?.score ?? null
                const effScore =
                    override && override.baseScore === serverScore ? override.score : serverScore
                return effScore === null || effScore === undefined
            }).length
        }
    }, [selectedCourse, inlineOverrides])

    const matrixAssessments = useMemo(() => {
        if (!matrixOnlyUngraded) return visibleAssessments
        return visibleAssessments.filter((a) => getAssessmentUngradedCount(a) > 0)
    }, [visibleAssessments, matrixOnlyUngraded, getAssessmentUngradedCount])

    const matrixFilteredStudents = useMemo(() => {
        if (!selectedCourse) return []
        const q = searchQuery.trim().toLowerCase()
        return selectedCourse.students.filter((student) => {
            if (matrixOnlyUngraded) {
                const hasUngraded = matrixAssessments.some((a) => {
                    const sub = a.submissions.find((s) => s.studentId === student.id) ?? null
                    if (!sub && normalizeFormat(a.format) !== 'offline') return false
                    const key = `${a.id}:${student.id}`
                    const override = inlineOverrides[key]
                    const serverScore = sub?.score ?? null
                    const effScore =
                        override && override.baseScore === serverScore ? override.score : serverScore
                    return effScore === null || effScore === undefined
                })
                if (!hasUngraded) return false
            }

            if (!q) return true
            if (
                student.name.toLowerCase().includes(q) ||
                (student.nim || '').toLowerCase().includes(q) ||
                student.email.toLowerCase().includes(q)
            ) {
                return true
            }
            return matrixAssessments.some((a) => {
                const sub = a.submissions.find((s) => s.studentId === student.id)
                if (!sub) return false
                const extracted = extractSubmissionLinks(sub)
                return extracted.links.some(
                    (l) => l.url.toLowerCase().includes(q) || l.label.toLowerCase().includes(q)
                )
            })
        })
    }, [selectedCourse, matrixAssessments, searchQuery, matrixOnlyUngraded, inlineOverrides])

    // KPI STATS
    const stats = useMemo(() => {
        if (!selectedCourse) {
            return { total: 0, submitted: 0, ontime: 0, late: 0, missing: 0, ungraded: 0, percent: 0, unit: 'mahasiswa' }
        }
        if (viewMode === 'detail' && selectedAssessment) {
            const total = detailRowsAll.length
            const submitted = detailRowsAll.filter((r) => r.submission !== null).length
            const ontime = detailRowsAll.filter((r) => r.timing === 'ontime').length
            const late = detailRowsAll.filter((r) => r.timing === 'late').length
            const missing = total - submitted
            const ungraded = detailRowsAll.filter((r) => r.submission !== null && !r.isGraded).length
            const percent = total > 0 ? Math.round((submitted / total) * 100) : 0
            return { total, submitted, ontime, late, missing, ungraded, percent, unit: 'mahasiswa' }
        }

        // Matrix mode aggregates across student x visible assessment slots
        const total = selectedCourse.students.length * visibleAssessments.length
        let submitted = 0
        let ontime = 0
        let late = 0
        let ungraded = 0
        for (const a of visibleAssessments) {
            const subMap = new Map(a.submissions.map((s) => [s.studentId, s]))
            for (const st of selectedCourse.students) {
                const sub = subMap.get(st.id)
                if (!sub) continue
                submitted++
                const timing = getSubmissionTimingStatus(sub, a.dueDate)
                if (timing === 'late') late++
                else ontime++
                const key = `${a.id}:${st.id}`
                const override = inlineOverrides[key]
                const effScore =
                    override && override.baseScore === sub.score ? override.score : sub.score
                if (effScore === null || effScore === undefined) ungraded++
            }
        }
        const missing = total - submitted
        const percent = total > 0 ? Math.round((submitted / total) * 100) : 0
        return { total, submitted, ontime, late, missing, ungraded, percent, unit: 'slot tugas' }
    }, [selectedCourse, selectedAssessment, viewMode, detailRowsAll, visibleAssessments, inlineOverrides])

    const handleCopyAllLinks = async (includeIdentity: boolean) => {
        const entries =
            viewMode === 'detail'
                ? detailFilteredRows.map((row) => ({
                      nim: row.student.nim,
                      name: row.student.name,
                      urls: row.extracted.urls,
                  }))
                : matrixFilteredStudents.flatMap((student) =>
                      visibleAssessments.map((a) => {
                          const sub = a.submissions.find((s) => s.studentId === student.id)
                          const extracted = extractSubmissionLinks(sub)
                          return {
                              nim: student.nim,
                              name: `${student.name} [${a.title}]`,
                              urls: extracted.urls,
                          }
                      })
                  )

        const text = buildCopyLinksText(entries, includeIdentity)
        if (!text) {
            toast({ title: 'Tidak ada link untuk disalin', variant: 'destructive' })
            return
        }
        try {
            await navigator.clipboard.writeText(text)
            const linkCount = entries.reduce((sum, e) => sum + e.urls.length, 0)
            toast({
                title: 'Semua link disalin',
                description: `${linkCount} URL berhasil disalin ke clipboard.`,
            })
        } catch {
            toast({ title: 'Gagal menyalin link', variant: 'destructive' })
        }
    }

    const totalCopyableLinks = useMemo(() => {
        if (viewMode === 'detail') {
            return detailFilteredRows.reduce((sum, r) => sum + r.extracted.urls.length, 0)
        }
        let count = 0
        for (const student of matrixFilteredStudents) {
            for (const a of visibleAssessments) {
                const sub = a.submissions.find((s) => s.studentId === student.id)
                if (sub) count += extractSubmissionLinks(sub).urls.length
            }
        }
        return count
    }, [viewMode, detailFilteredRows, matrixFilteredStudents, visibleAssessments])

    if (courses.length === 0) {
        return (
            <Card>
                <CardContent className="py-16 text-center text-muted-foreground">
                    <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <h3 className="font-semibold text-foreground text-base">Belum Ada Kelas Tersedia</h3>
                    <p className="text-sm mt-1">
                        {showInstructor
                            ? 'Belum ada kelas pada program studi aktif saat ini.'
                            : 'Anda belum mengampu kelas pada program studi aktif saat ini.'}
                    </p>
                </CardContent>
            </Card>
        )
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Filters Card */}
            <Card>
                <CardHeader className="pb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b bg-muted/20">
                    <div>
                        <CardTitle className="text-lg">Filter Kelas & Tugas</CardTitle>
                        <CardDescription>
                            Pilih kelas dan tugas untuk melihat rangkuman seluruh link yang dikirim mahasiswa.
                        </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div
                            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 transition-colors ${
                                includeOffline
                                    ? 'border-primary/50 bg-primary/10 text-foreground'
                                    : 'border-border bg-background text-muted-foreground'
                            }`}
                        >
                            <Switch
                                id="include-offline"
                                checked={includeOffline}
                                onCheckedChange={handleToggleIncludeOffline}
                            />
                            <Label
                                htmlFor="include-offline"
                                className="text-xs font-medium cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                            >
                                <span>Sertakan Offline/Lisan</span>
                                <Badge
                                    variant={offlineAssessmentsCount > 0 ? 'secondary' : 'outline'}
                                    className="text-[10px] px-1.5 py-0 h-4 font-normal"
                                >
                                    {offlineAssessmentsCount}
                                </Badge>
                            </Label>
                        </div>
                        <div className="inline-flex rounded-lg border bg-muted p-1">
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'detail' ? 'default' : 'ghost'}
                                className="h-8 gap-1.5 px-3 text-xs"
                                onClick={() => handleViewModeChange('detail')}
                            >
                                <List className="h-3.5 w-3.5" />
                                Detail Per Tugas
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'matrix' ? 'default' : 'ghost'}
                                className="h-8 gap-1.5 px-3 text-xs"
                                onClick={() => handleViewModeChange('matrix')}
                            >
                                <Grid3X3 className="h-3.5 w-3.5" />
                                Matriks Per Kelas
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="pt-5">
                    <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${viewMode === 'detail' ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
                        {/* Periode */}
                        <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Semester / Tahun Ajaran</Label>
                            <Select value={selectedPeriod} onValueChange={handlePeriodChange}>
                                <SelectTrigger className="w-full overflow-hidden">
                                    <span className="truncate block">
                                        <SelectValue placeholder="Semua Periode" />
                                    </span>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Periode</SelectItem>
                                    {periods.map((p) => (
                                        <SelectItem key={p} value={p}>
                                            {getPeriodLabel(p)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Mata Kuliah */}
                        <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Mata Kuliah</Label>
                            <Select value={effectiveSubjectId} onValueChange={handleSubjectChange}>
                                <SelectTrigger className="w-full overflow-hidden">
                                    <span className="truncate block">
                                        <SelectValue placeholder="Semua Mata Kuliah" />
                                    </span>
                                </SelectTrigger>
                                <SelectContent className="max-w-[340px]">
                                    <SelectItem value="all">Semua Mata Kuliah</SelectItem>
                                    {subjects.map((s) => (
                                        <SelectItem key={s.id} value={s.id}>
                                            <span className="truncate block pr-2">{s.code} - {s.title}</span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Kelas */}
                        <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Kelas</Label>
                            <Select
                                value={effectiveCourseId}
                                onValueChange={handleCourseChange}
                                disabled={availableCourses.length === 0}
                            >
                                <SelectTrigger className="w-full overflow-hidden">
                                    <span className="truncate block">
                                        <SelectValue placeholder="Pilih Kelas" />
                                    </span>
                                </SelectTrigger>
                                <SelectContent className="max-w-[380px]">
                                    {availableCourses.map((c) => (
                                        <SelectItem key={c.id} value={c.id}>
                                            <span className="truncate block pr-2">
                                                {c.subjectCode} · {c.classCode || 'Reguler'}
                                                {c.schedule ? ` (${c.schedule})` : ''}
                                                {showInstructor ? ` — ${c.instructorName}` : ''}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Tugas (Detail Mode only) */}
                        {viewMode === 'detail' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs text-muted-foreground">Tugas</Label>
                                <Select
                                    value={effectiveAssessmentId}
                                    onValueChange={handleAssessmentChange}
                                    disabled={visibleAssessments.length === 0}
                                >
                                    <SelectTrigger className="w-full overflow-hidden">
                                        <span className="truncate block">
                                            <SelectValue placeholder={visibleAssessments.length === 0 ? 'Tidak ada tugas link' : 'Pilih Tugas'} />
                                        </span>
                                    </SelectTrigger>
                                    <SelectContent className="max-w-[360px]">
                                        {visibleAssessments.map((a) => (
                                            <SelectItem key={a.id} value={a.id}>
                                                <span className="truncate block pr-2">
                                                    {a.title} ({a.type})
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    {selectedCourse && (
                        <div className="mt-4 pt-4 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                                {selectedCourse.subjectCode} — {selectedCourse.subjectTitle}
                            </span>
                            <Badge variant="secondary" className="text-[11px]">
                                Kelas {selectedCourse.classCode || 'Reguler'}
                            </Badge>
                            <Badge variant="outline" className="text-[11px]">
                                {selectedCourse.semester} {selectedCourse.academicYear}
                            </Badge>
                            {showInstructor && (
                                <span>Dosen: <strong className="text-foreground">{selectedCourse.instructorName}</strong></span>
                            )}
                            {offlineAssessmentsCount > 0 && (
                                <Badge
                                    variant="outline"
                                    className={
                                        includeOffline
                                            ? 'text-[11px] bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                            : 'text-[11px] text-muted-foreground'
                                    }
                                >
                                    {includeOffline
                                        ? `Termasuk ${offlineAssessmentsCount} tugas Offline/Lisan`
                                        : `${offlineAssessmentsCount} tugas Offline/Lisan disembunyikan`}
                                </Badge>
                            )}
                            {viewMode === 'detail' && selectedAssessment && (
                                <>
                                    <span>•</span>
                                    <span>
                                        Tenggat:{' '}
                                        <strong className="text-foreground">
                                            {selectedAssessment.dueDate
                                                ? formatDateTime(selectedAssessment.dueDate, {
                                                      dateStyle: 'medium',
                                                      timeStyle: 'short',
                                                  })
                                                : 'Tidak ada'}
                                        </strong>
                                    </span>
                                </>
                            )}
                        </div>
                    )}
                    {selectedCourse && viewMode === 'detail' && selectedAssessment && (
                        <div className="mt-3 rounded-lg border bg-muted/20 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <FileText className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-xs font-semibold text-foreground">
                                            Deskripsi Tugas:
                                        </span>
                                        {selectedAssessment.assessmentClos.map((ac) => (
                                            <Badge
                                                key={ac.cloId}
                                                variant="outline"
                                                className="text-[10px] px-1.5 py-0 h-4 bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 font-normal"
                                            >
                                                {ac.clo.code} ({ac.weight}%)
                                            </Badge>
                                        ))}
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">
                                        {selectedAssessment.description && stripHtml(selectedAssessment.description).trim()
                                            ? stripHtml(selectedAssessment.description).trim()
                                            : 'Belum ada deskripsi yang ditambahkan untuk tugas ini.'}
                                    </p>
                                </div>
                            </div>
                            <AssessmentDescriptionSheet
                                assessment={selectedAssessment}
                                trigger={
                                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs shrink-0 self-start sm:self-center">
                                        <FileText className="h-3.5 w-3.5" />
                                        Lihat Deskripsi
                                    </Button>
                                }
                            />
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* KPI Summary Cards */}
            {selectedCourse && visibleAssessments.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>{viewMode === 'detail' ? 'Total Mahasiswa' : 'Total Slot Tugas'}</span>
                                <Users className="h-3.5 w-3.5" />
                            </div>
                            <div className="text-2xl font-bold">{stats.total}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>Sudah Kumpul</span>
                                <Link2 className="h-3.5 w-3.5 text-blue-600" />
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.submitted}</span>
                                <span className="text-xs font-medium text-muted-foreground">{stats.percent}%</span>
                            </div>
                            <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${stats.percent}%` }} />
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>Tepat Waktu</span>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            </div>
                            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.ontime}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>Terlambat</span>
                                <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                            </div>
                            <div className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.late}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>Belum Kumpul</span>
                                <AlertCircle className="h-3.5 w-3.5 text-slate-500" />
                            </div>
                            <div className="text-2xl font-bold text-slate-600 dark:text-slate-300">{stats.missing}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span>Belum Dinilai</span>
                                <Clock className="h-3.5 w-3.5 text-amber-500" />
                            </div>
                            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.ungraded}</div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Main Table Card */}
            <Card>
                <CardHeader className="border-b pb-4 gap-4">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                        {/* Search + Status + Sort */}
                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 flex-1">
                            <div className="relative flex-1 min-w-[220px] max-w-sm">
                                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari NIM, nama, URL, atau domain..."
                                    className="pl-9 h-9"
                                />
                            </div>

                            {viewMode === 'matrix' && canGrade && (
                                <div
                                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 h-9 transition-colors ${
                                        matrixOnlyUngraded
                                            ? 'border-amber-400/70 bg-amber-50 text-amber-900 dark:border-amber-600/70 dark:bg-amber-950/50 dark:text-amber-200'
                                            : 'border-border bg-background text-muted-foreground'
                                    }`}
                                >
                                    <Switch
                                        id="matrix-only-ungraded"
                                        checked={matrixOnlyUngraded}
                                        onCheckedChange={setMatrixOnlyUngraded}
                                    />
                                    <Label
                                        htmlFor="matrix-only-ungraded"
                                        className="text-xs font-medium cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                                    >
                                        <span>Hanya Belum Dinilai</span>
                                        <Badge
                                            variant={stats.ungraded > 0 ? 'secondary' : 'outline'}
                                            className="text-[10px] px-1.5 py-0 h-4 font-normal"
                                        >
                                            {stats.ungraded}
                                        </Badge>
                                    </Label>
                                </div>
                            )}

                            {viewMode === 'detail' && (
                                <>
                                    <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                                        <SelectTrigger className="w-full sm:w-[175px] h-9">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Semua Status</SelectItem>
                                            <SelectItem value="submitted">Sudah Mengumpulkan</SelectItem>
                                            <SelectItem value="ontime">Tepat Waktu</SelectItem>
                                            <SelectItem value="late">Terlambat</SelectItem>
                                            <SelectItem value="missing">Belum Mengumpulkan</SelectItem>
                                            <SelectItem value="ungraded">Belum Dinilai</SelectItem>
                                            <SelectItem value="graded">Sudah Dinilai</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                                        <SelectTrigger className="w-full sm:w-[175px] h-9">
                                            <SelectValue placeholder="Urutkan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="nim_asc">Urut: NIM (A-Z)</SelectItem>
                                            <SelectItem value="name_asc">Urut: Nama (A-Z)</SelectItem>
                                            <SelectItem value="submitted_desc">Kumpul Terbaru</SelectItem>
                                            <SelectItem value="submitted_asc">Kumpul Terlama</SelectItem>
                                            <SelectItem value="status">Urut: Status</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </>
                            )}
                        </div>

                        {/* Actions: Copy All & Export Excel */}
                        {selectedCourse && visibleAssessments.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="sm" className="gap-2" disabled={totalCopyableLinks === 0}>
                                            <Copy className="h-4 w-4" />
                                            Salin Semua Link ({totalCopyableLinks})
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => handleCopyAllLinks(false)}>
                                            Salin URL saja (1 baris per link)
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleCopyAllLinks(true)}>
                                            Salin dengan NIM &amp; Nama
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                {viewMode === 'detail' && selectedAssessment ? (
                                    <ExportSubmissionLinksButton
                                        mode="detail"
                                        course={selectedCourse}
                                        assessment={selectedAssessment}
                                        rows={detailFilteredRows.map((r) => ({
                                            student: r.student,
                                            submission: r.submission,
                                        }))}
                                    />
                                ) : (
                                    <ExportSubmissionLinksButton
                                        mode="matrix"
                                        course={selectedCourse}
                                        assessments={visibleAssessments}
                                        students={matrixFilteredStudents}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    {!selectedCourse || visibleAssessments.length === 0 ? (
                        <div className="py-16 px-4 text-center text-muted-foreground">
                            <FileSpreadsheet className="h-10 w-10 mx-auto mb-3 opacity-30" />
                            <h3 className="font-semibold text-foreground">Belum Ada Tugas Berbentuk Link / Upload</h3>
                            <p className="text-sm mt-1 max-w-md mx-auto">
                                {includeOffline
                                    ? 'Kelas ini belum memiliki tugas non-kuis yang dapat dirangkum.'
                                    : 'Kelas ini belum memiliki tugas unggah/link. Aktifkan opsi "Sertakan Offline/Lisan" jika ingin melihat tugas non-online.'}
                            </p>
                        </div>
                    ) : viewMode === 'detail' && selectedAssessment ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/30">
                                        <TableHead className="w-[48px] text-center">No</TableHead>
                                        <TableHead className="w-[130px]">NIM</TableHead>
                                        <TableHead className="min-w-[190px]">Nama Mahasiswa</TableHead>
                                        <TableHead className="w-[155px]">Status</TableHead>
                                        <TableHead className="min-w-[290px]">Link Tugas</TableHead>
                                        <TableHead className="w-[175px]">Waktu Kumpul</TableHead>
                                        <TableHead className="w-[95px] text-center">Nilai</TableHead>
                                        {canGrade && <TableHead className="w-[135px] text-right pr-6">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {detailFilteredRows.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={canGrade ? 8 : 7} className="text-center py-12 text-muted-foreground">
                                                Tidak ada data yang cocok dengan filter atau pencarian.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        detailFilteredRows.map((row, idx) => {
                                            const { student, submission, extracted, timing, isGraded } = row
                                            const lateDuration =
                                                submission && selectedAssessment.dueDate
                                                    ? getLateDuration(submission.submittedAt, selectedAssessment.dueDate)
                                                    : null
                                            const scoreLabel = formatScoreShort(submission?.score)

                                            return (
                                                <TableRow key={student.id} className="hover:bg-muted/30 align-top">
                                                    <TableCell className="text-center text-muted-foreground text-xs pt-4">
                                                        {idx + 1}
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs pt-4">
                                                        {student.nim || <span className="text-muted-foreground">—</span>}
                                                    </TableCell>
                                                    <TableCell className="pt-3.5">
                                                        <div className="font-medium text-sm">{student.name}</div>
                                                        <div className="text-[11px] text-muted-foreground">{student.email}</div>
                                                        {submission && submission.history.length > 0 && (
                                                            <Dialog>
                                                                <DialogTrigger asChild>
                                                                    <button
                                                                        type="button"
                                                                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 hover:underline"
                                                                    >
                                                                        <History className="h-3 w-3" />
                                                                        {submission.history.length} riwayat revisi
                                                                    </button>
                                                                </DialogTrigger>
                                                                <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
                                                                    <DialogHeader>
                                                                        <DialogTitle>Riwayat Revisi: {student.name}</DialogTitle>
                                                                        <DialogDescription>
                                                                            Pengumpulan sebelumnya yang pernah dikembalikan atau direvisi.
                                                                        </DialogDescription>
                                                                    </DialogHeader>
                                                                    <div className="space-y-3 py-2">
                                                                        {submission.history.map((h) => {
                                                                            const histExtracted = extractSubmissionLinks(h)
                                                                            return (
                                                                                <div key={h.id} className="rounded-lg border p-3 bg-muted/20 space-y-2 text-sm">
                                                                                    <div className="text-xs text-muted-foreground">
                                                                                        Dikembalikan: {formatDateTime(h.rejectedAt, { dateStyle: 'medium', timeStyle: 'short' })}
                                                                                    </div>
                                                                                    {histExtracted.links.length > 0 ? (
                                                                                        <div className="flex flex-col gap-1">
                                                                                            {histExtracted.links.map((hl, i) => (
                                                                                                <a
                                                                                                    key={i}
                                                                                                    href={hl.url}
                                                                                                    target="_blank"
                                                                                                    rel="noopener noreferrer"
                                                                                                    className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1 break-all"
                                                                                                >
                                                                                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                                                                                    {hl.label}: {hl.url}
                                                                                                </a>
                                                                                            ))}
                                                                                        </div>
                                                                                    ) : (
                                                                                        <p className="text-xs italic text-muted-foreground">
                                                                                            {h.content || 'Tidak ada tautan.'}
                                                                                        </p>
                                                                                    )}
                                                                                    {h.feedback && (
                                                                                        <div className="text-xs bg-background rounded border p-2">
                                                                                            <span className="font-medium">Catatan:</span> {h.feedback}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )
                                                                        })}
                                                                    </div>
                                                                </DialogContent>
                                                            </Dialog>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="pt-3.5">
                                                        {timing === 'missing' ? (
                                                            <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400">
                                                                Belum Kumpul
                                                            </Badge>
                                                        ) : (
                                                            <div className="flex flex-col gap-1 items-start">
                                                                {timing === 'late' ? (
                                                                    <Badge variant="destructive" className="text-[11px]">
                                                                        Terlambat
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                                                        Tepat Waktu
                                                                    </Badge>
                                                                )}
                                                                {lateDuration && (
                                                                    <span className="text-[10px] text-red-500">+{lateDuration}</span>
                                                                )}
                                                                {isGraded && (
                                                                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                                                                        Dinilai
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="pt-3">
                                                        {!submission ? (
                                                            <span className="text-xs text-muted-foreground italic">—</span>
                                                        ) : extracted.links.length > 0 ? (
                                                            <div className="flex flex-col gap-1.5">
                                                                {extracted.links.map((link, linkIdx) => (
                                                                    <div key={`${submission.id}-link-${linkIdx}`} className="flex items-center gap-1.5 min-w-0">
                                                                        <a
                                                                            href={link.url}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            title={link.url}
                                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium hover:opacity-85 transition-opacity max-w-[320px] min-w-0 ${LINK_BADGE_STYLES[link.kind]}`}
                                                                        >
                                                                            <span className="shrink-0 font-semibold">{link.label}</span>
                                                                            {extracted.links.length > 1 && (
                                                                                <span className="opacity-70 shrink-0">#{linkIdx + 1}</span>
                                                                            )}
                                                                            <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                                                                        </a>
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="h-7 w-7 shrink-0"
                                                                            title="Salin URL"
                                                                            onClick={() => handleCopySingle(link.url)}
                                                                        >
                                                                            {copiedUrl === link.url ? (
                                                                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                                                            ) : (
                                                                                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                                                            )}
                                                                        </Button>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : extracted.noteType === 'gamification' ? (
                                                            <span className="inline-flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400 italic">
                                                                <Sparkles className="h-3.5 w-3.5" />
                                                                Konversi Gamifikasi
                                                            </span>
                                                        ) : extracted.noteType === 'offline' ? (
                                                            <span className="text-xs text-muted-foreground italic">
                                                                Penilaian Offline / Lisan
                                                            </span>
                                                        ) : extracted.noteType === 'text' ? (
                                                            <span className="text-xs text-muted-foreground break-words">
                                                                {extracted.rawText}
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground italic">
                                                                Tidak ada link valid
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-xs pt-4 text-muted-foreground">
                                                        {submission
                                                            ? formatDateTime(submission.submittedAt, {
                                                                  dateStyle: 'medium',
                                                                  timeStyle: 'short',
                                                              })
                                                            : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-center pt-3.5">
                                                        {scoreLabel !== null ? (
                                                            <span className="font-bold text-sm text-primary">{scoreLabel}</span>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">—</span>
                                                        )}
                                                    </TableCell>
                                                    {canGrade && (
                                                        <TableCell className="text-right pr-6 pt-3">
                                                            {submission || normalizeFormat(selectedAssessment.format) === 'offline' ? (
                                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                                    {submission &&
                                                                        normalizeFormat(selectedAssessment.format) !== 'offline' &&
                                                                        normalizeFormat(selectedAssessment.format) !== 'quiz' && (
                                                                            <TeacherSubmitForStudentDialog
                                                                                assessmentId={selectedAssessment.id}
                                                                                studentId={student.id}
                                                                                studentName={student.name}
                                                                                assessmentTitle={selectedAssessment.title}
                                                                                isEdit={true}
                                                                                existingUrls={extracted.links.map((l) => l.url)}
                                                                                triggerButton={
                                                                                    <Button
                                                                                        variant="outline"
                                                                                        size="sm"
                                                                                        className="h-8 text-xs gap-1"
                                                                                        title="Edit Link Tugas"
                                                                                    >
                                                                                        <Pencil className="h-3.5 w-3.5" />
                                                                                        Edit Link
                                                                                    </Button>
                                                                                }
                                                                            />
                                                                        )}
                                                                    <GradeSubmissionDialog
                                                                        submissionId={submission?.id}
                                                                        studentId={student.id}
                                                                        assessmentId={selectedAssessment.id}
                                                                        studentName={student.name}
                                                                        currentScore={submission?.score}
                                                                        currentFeedback={submission?.feedback}
                                                                        assessmentClos={selectedAssessment.assessmentClos}
                                                                        existingCloScores={submission?.cloScores}
                                                                        format={selectedAssessment.format}
                                                                        triggerButton={
                                                                            <Button
                                                                                variant={isGraded ? 'outline' : 'default'}
                                                                                size="sm"
                                                                                className="h-8 text-xs"
                                                                            >
                                                                                {isGraded ? 'Edit Nilai' : 'Beri Nilai'}
                                                                            </Button>
                                                                        }
                                                                    />
                                                                </div>
                                                            ) : normalizeFormat(selectedAssessment.format) !== 'quiz' ? (
                                                                <TeacherSubmitForStudentDialog
                                                                    assessmentId={selectedAssessment.id}
                                                                    studentId={student.id}
                                                                    studentName={student.name}
                                                                    assessmentTitle={selectedAssessment.title}
                                                                />
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">—</span>
                                                            )}
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            )
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        /* MATRIX VIEW */
                        <div>
                            {canGrade && (
                                <div className="px-4 py-2.5 text-xs text-muted-foreground bg-muted/20 border-b flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="font-medium text-foreground">Mode Penilaian Cepat:</span>
                                        <span>
                                            Klik <strong>Beri Nilai</strong> atau angka nilai di sel. Tugas <strong>1 CLO</strong> langsung input di tempat (<kbd className="px-1 py-0.5 text-[10px] rounded border bg-background">Enter</kbd> simpan &amp; lanjut mahasiswa berikutnya, <kbd className="px-1 py-0.5 text-[10px] rounded border bg-background">Esc</kbd> batal); tugas <strong>multi-CLO</strong> membuka dialog penilaian per-CLO.
                                        </span>
                                    </div>
                                    {matrixOnlyUngraded && (
                                        <Badge
                                            variant="outline"
                                            className="text-[10px] bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 shrink-0"
                                        >
                                            Filter aktif: {matrixAssessments.length}/{visibleAssessments.length} tugas · {matrixFilteredStudents.length} mahasiswa
                                        </Badge>
                                    )}
                                </div>
                            )}
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-muted/30">
                                            <TableHead className="w-[120px] min-w-[120px] max-w-[120px] sticky left-0 z-20 bg-muted/95 backdrop-blur border-r">
                                                NIM
                                            </TableHead>
                                            <TableHead className="min-w-[200px] sticky left-[120px] z-20 bg-muted/95 backdrop-blur border-r">
                                                Nama Mahasiswa
                                            </TableHead>
                                            {matrixAssessments.map((a) => {
                                                const enrolledIds = new Set(selectedCourse.students.map((st) => st.id))
                                                const relevantSubs = a.submissions.filter((s) => enrolledIds.has(s.studentId))
                                                const subCount = relevantSubs.length
                                                const ungradedCount = getAssessmentUngradedCount(a)
                                                const isSingleClo = isSingleCloInlineEligible(a)
                                                const descPreview = a.description
                                                    ? stripHtml(a.description).trim()
                                                    : ''

                                                return (
                                                    <TableHead key={a.id} className="min-w-[190px] align-top border-r last:border-r-0">
                                                        <div className="flex items-start justify-between gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenAssessmentDetail(a.id)}
                                                                className="text-left hover:text-primary transition-colors flex-1 min-w-0"
                                                                title="Klik untuk membuka tampilan detail tugas ini"
                                                            >
                                                                <div className="font-semibold text-xs leading-snug line-clamp-2">
                                                                    {a.title}
                                                                </div>
                                                            </button>
                                                            <AssessmentDescriptionSheet
                                                                assessment={a}
                                                                onOpenDetail={() => handleOpenAssessmentDetail(a.id)}
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        className={`shrink-0 rounded p-1 transition-colors hover:bg-muted ${
                                                                            descPreview
                                                                                ? 'text-primary hover:text-primary'
                                                                                : 'text-muted-foreground/60 hover:text-foreground'
                                                                        }`}
                                                                        title={
                                                                            descPreview
                                                                                ? `Lihat deskripsi: ${descPreview.slice(0, 120)}${descPreview.length > 120 ? '...' : ''}`
                                                                                : 'Lihat detail & deskripsi tugas (belum ada deskripsi)'
                                                                        }
                                                                    >
                                                                        <FileText className="h-3.5 w-3.5" />
                                                                    </button>
                                                                }
                                                            />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenAssessmentDetail(a.id)}
                                                            className="text-left w-full"
                                                            title="Klik untuk membuka tampilan detail tugas ini"
                                                        >
                                                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                                                                    {subCount}/{selectedCourse.students.length}
                                                                </Badge>
                                                                {normalizeFormat(a.format) === 'offline' && (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="text-[9px] px-1 py-0 h-4 bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800 font-normal"
                                                                    >
                                                                        Offline
                                                                    </Badge>
                                                                )}
                                                                {ungradedCount > 0 && (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="text-[10px] px-1.5 py-0 h-4 bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 font-normal"
                                                                    >
                                                                        {ungradedCount} belum dinilai
                                                                    </Badge>
                                                                )}
                                                                {canGrade && (
                                                                    <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-normal text-muted-foreground">
                                                                        {isSingleClo ? 'Inline' : `${a.assessmentClos.length} CLO`}
                                                                    </Badge>
                                                                )}
                                                                {a.dueDate && (
                                                                    <span className="text-[10px] font-normal text-muted-foreground">
                                                                        {formatDateTime(a.dueDate, { dateStyle: 'short' })}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    </TableHead>
                                                )
                                            })}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {matrixAssessments.length === 0 || matrixFilteredStudents.length === 0 ? (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={2 + matrixAssessments.length}
                                                    className="text-center py-12 text-muted-foreground"
                                                >
                                                    {matrixOnlyUngraded
                                                        ? 'Semua tugas yang terkumpul sudah dinilai.'
                                                        : 'Tidak ada mahasiswa yang cocok dengan pencarian.'}
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            matrixFilteredStudents.map((student, studentIdx) => (
                                                <TableRow key={student.id} className="hover:bg-muted/20">
                                                    <TableCell className="w-[120px] min-w-[120px] max-w-[120px] font-mono text-xs sticky left-0 z-10 bg-background border-r align-top pt-3.5">
                                                        {student.nim || '—'}
                                                    </TableCell>
                                                    <TableCell className="sticky left-[120px] z-10 bg-background border-r align-top pt-3">
                                                        <div className="font-medium text-sm">{student.name}</div>
                                                    </TableCell>
                                                    {matrixAssessments.map((a) => {
                                                        const sub = a.submissions.find((s) => s.studentId === student.id) ?? null
                                                        const extracted = extractSubmissionLinks(sub)
                                                        const timing = getSubmissionTimingStatus(sub, a.dueDate)
                                                        const effGrade = getEffectiveGrade(a.id, student.id, sub)
                                                        const scoreLabel = formatScoreShort(effGrade.score)
                                                        const canGradeCell = canGrade && (sub !== null || normalizeFormat(a.format) === 'offline')
                                                        const isUngradedHighlight =
                                                            canGradeCell && (effGrade.score === null || effGrade.score === undefined)
                                                        const isEditing =
                                                            activeInlineCell?.studentId === student.id &&
                                                            activeInlineCell?.assessmentId === a.id

                                                        const handleMoveNext = () => {
                                                            if (!isSingleCloInlineEligible(a)) {
                                                                setActiveInlineCell(null)
                                                                return
                                                            }
                                                            for (let i = studentIdx + 1; i < matrixFilteredStudents.length; i++) {
                                                                const nextStudent = matrixFilteredStudents[i]
                                                                const nextSub = a.submissions.find((s) => s.studentId === nextStudent.id)
                                                                if (nextSub || normalizeFormat(a.format) === 'offline') {
                                                                    setActiveInlineCell({
                                                                        studentId: nextStudent.id,
                                                                        assessmentId: a.id,
                                                                    })
                                                                    return
                                                                }
                                                            }
                                                            setActiveInlineCell(null)
                                                        }

                                                        return (
                                                            <TableCell
                                                                key={`${student.id}-${a.id}`}
                                                                className={`align-top border-r last:border-r-0 p-2.5 transition-opacity ${
                                                                    isUngradedHighlight
                                                                        ? 'bg-amber-50/40 dark:bg-amber-950/15'
                                                                        : matrixOnlyUngraded
                                                                          ? 'opacity-45'
                                                                          : ''
                                                                }`}
                                                            >
                                                                {!sub && normalizeFormat(a.format) !== 'offline' ? (
                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                        <Badge variant="outline" className="text-[10px] text-muted-foreground border-dashed font-normal">
                                                                            Belum
                                                                        </Badge>
                                                                        {canGrade && normalizeFormat(a.format) !== 'quiz' && (
                                                                            <TeacherSubmitForStudentDialog
                                                                                assessmentId={a.id}
                                                                                studentId={student.id}
                                                                                studentName={student.name}
                                                                                assessmentTitle={a.title}
                                                                                triggerButton={
                                                                                    <Button
                                                                                        variant="ghost"
                                                                                        size="sm"
                                                                                        className="h-5 px-1.5 text-[10px] text-primary hover:text-primary"
                                                                                    >
                                                                                        + Input
                                                                                    </Button>
                                                                                }
                                                                            />
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <div className="flex flex-col gap-1.5">
                                                                        <div className="flex items-center gap-1 flex-wrap">
                                                                            {sub ? (
                                                                                timing === 'late' ? (
                                                                                    <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
                                                                                        Telat
                                                                                    </Badge>
                                                                                ) : (
                                                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                                                                        Tepat
                                                                                    </Badge>
                                                                                )
                                                                            ) : (
                                                                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-muted-foreground">
                                                                                    Offline
                                                                                </Badge>
                                                                            )}
                                                                            {!canGrade && scoreLabel !== null && (
                                                                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-semibold">
                                                                                    {scoreLabel}
                                                                                </Badge>
                                                                            )}
                                                                            {sub &&
                                                                                canGrade &&
                                                                                normalizeFormat(a.format) !== 'offline' &&
                                                                                normalizeFormat(a.format) !== 'quiz' && (
                                                                                    <TeacherSubmitForStudentDialog
                                                                                        assessmentId={a.id}
                                                                                        studentId={student.id}
                                                                                        studentName={student.name}
                                                                                        assessmentTitle={a.title}
                                                                                        isEdit={true}
                                                                                        existingUrls={extracted.links.map((l) => l.url)}
                                                                                        triggerButton={
                                                                                            <Button
                                                                                                variant="ghost"
                                                                                                size="icon"
                                                                                                className="h-4 w-4 p-0 text-muted-foreground hover:text-primary"
                                                                                                title="Edit Link Tugas"
                                                                                            >
                                                                                                <Pencil className="h-2.5 w-2.5" />
                                                                                            </Button>
                                                                                        }
                                                                                    />
                                                                                )}
                                                                        </div>

                                                                        {canGradeCell && (
                                                                            <MatrixQuickGradeCell
                                                                                assessment={a}
                                                                                student={student}
                                                                                submission={sub}
                                                                                effectiveScore={effGrade.score}
                                                                                effectiveCloScores={effGrade.cloScores}
                                                                                isEditing={isEditing}
                                                                                onStartEdit={() =>
                                                                                    setActiveInlineCell({
                                                                                        studentId: student.id,
                                                                                        assessmentId: a.id,
                                                                                    })
                                                                                }
                                                                                onCancelEdit={() => setActiveInlineCell(null)}
                                                                                onSaved={(result, moveNext) => {
                                                                                    const key = `${a.id}:${student.id}`
                                                                                    setInlineOverrides((prev) => ({
                                                                                        ...prev,
                                                                                        [key]: {
                                                                                            baseScore: sub?.score ?? null,
                                                                                            score: result.score,
                                                                                            cloScores: result.cloScores,
                                                                                        },
                                                                                    }))
                                                                                    if (moveNext) {
                                                                                        handleMoveNext()
                                                                                    } else {
                                                                                        setActiveInlineCell(null)
                                                                                    }
                                                                                }}
                                                                            />
                                                                        )}

                                                                        {sub && (
                                                                            extracted.links.length > 0 ? (
                                                                                <div className="flex flex-wrap gap-1">
                                                                                    {extracted.links.map((link, i) => (
                                                                                        <a
                                                                                            key={i}
                                                                                            href={link.url}
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            title={`${link.label}: ${link.url}`}
                                                                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium hover:opacity-80 ${LINK_BADGE_STYLES[link.kind]}`}
                                                                                        >
                                                                                            <span>Link {i + 1}</span>
                                                                                            <ExternalLink className="h-2.5 w-2.5" />
                                                                                        </a>
                                                                                    ))}
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-[10px] italic text-muted-foreground">
                                                                                    {extracted.noteType === 'gamification'
                                                                                        ? 'Gamifikasi'
                                                                                        : extracted.noteType === 'offline'
                                                                                          ? 'Offline'
                                                                                          : 'Non-link'}
                                                                                </span>
                                                                            )
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </TableCell>
                                                        )
                                                    })}
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
