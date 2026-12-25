'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Pencil, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { GradeSubmissionDialog } from '@/app/components/dosen/GradeSubmissionDialog'
import { gradeSubmission } from '@/app/actions/assessmentActions'
import type {
    SummaryAssessment,
    SummaryCloScore,
    SummaryStudent,
    SummarySubmission,
} from '@/app/actions/submissionSummaryActions'
import { formatScoreShort } from '@/lib/submissionLinks'
import { useToast } from '@/hooks/use-toast'

export function isSingleCloInlineEligible(assessment: SummaryAssessment): boolean {
    if ((assessment.format || '').trim().toLowerCase() === 'quiz') return false
    if (assessment.assessmentClos.length !== 1) return false
    return Math.abs(assessment.assessmentClos[0].weight - 100) < 0.01
}

function InlineGradeEditor({
    initialValue,
    saving,
    onSave,
    onCancel,
    dialogProps,
}: {
    initialValue: string
    saving: boolean
    onSave: (value: string, moveNext: boolean) => void
    onCancel: () => void
    dialogProps: React.ComponentProps<typeof GradeSubmissionDialog>
}) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [draftValue, setDraftValue] = useState(initialValue)

    useEffect(() => {
        const id = requestAnimationFrame(() => {
            inputRef.current?.focus()
            inputRef.current?.select()
        })
        return () => cancelAnimationFrame(id)
    }, [])

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            onSave(draftValue, true)
        } else if (e.key === 'Escape') {
            e.preventDefault()
            onCancel()
        }
    }

    return (
        <div className="flex items-center gap-1 flex-wrap">
            <Input
                ref={inputRef}
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={saving}
                placeholder="0-100"
                className="h-6 w-[62px] px-1.5 text-[11px] font-medium"
            />
            <Button
                type="button"
                variant="default"
                size="icon"
                className="h-6 w-6 shrink-0"
                disabled={saving}
                title="Simpan (Enter)"
                onClick={() => onSave(draftValue, false)}
            >
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                disabled={saving}
                title="Batal (Esc)"
                onClick={onCancel}
            >
                <X className="h-3 w-3" />
            </Button>
            <GradeSubmissionDialog
                {...dialogProps}
                triggerButton={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        disabled={saving}
                        title="Buka dialog nilai lengkap & feedback"
                    >
                        <SlidersHorizontal className="h-3 w-3" />
                    </Button>
                }
            />
        </div>
    )
}

export function MatrixQuickGradeCell({
    assessment,
    student,
    submission,
    effectiveScore,
    effectiveCloScores,
    isEditing,
    onStartEdit,
    onCancelEdit,
    onSaved,
}: {
    assessment: SummaryAssessment
    student: SummaryStudent
    submission: SummarySubmission | null
    effectiveScore: number | null | undefined
    effectiveCloScores: SummaryCloScore[]
    isEditing: boolean
    onStartEdit: () => void
    onCancelEdit: () => void
    onSaved: (
        result: { score: number; cloScores: SummaryCloScore[] },
        moveNext: boolean
    ) => void
}) {
    const { toast } = useToast()
    const canInline = isSingleCloInlineEligible(assessment)
    const scoreLabel = formatScoreShort(effectiveScore)
    const isGraded = effectiveScore !== null && effectiveScore !== undefined

    const [saving, setSaving] = useState(false)
    const [justSaved, setJustSaved] = useState(false)

    const dialogProps = {
        submissionId: submission?.id,
        studentId: student.id,
        assessmentId: assessment.id,
        studentName: student.name,
        currentScore: effectiveScore,
        currentFeedback: submission?.feedback,
        assessmentClos: assessment.assessmentClos,
        existingCloScores: effectiveCloScores,
        format: assessment.format,
    }

    // Multi-CLO (or non-100% single CLO / no CLO): always use GradeSubmissionDialog
    if (!canInline) {
        const cloCount = assessment.assessmentClos.length
        const tooltip = isGraded
            ? `Klik untuk edit nilai${cloCount > 1 ? ` (${cloCount} CLO)` : ''}`
            : `Beri nilai${cloCount > 1 ? ` per-CLO (${cloCount} CLO)` : ''}`

        return (
            <div className="inline-flex w-fit">
                <GradeSubmissionDialog
                    key={`${assessment.id}-${student.id}-${scoreLabel ?? 'none'}`}
                    {...dialogProps}
                    triggerButton={
                        isGraded ? (
                            <button
                                type="button"
                                title={tooltip}
                                className="inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors cursor-pointer"
                            >
                                <span>{scoreLabel}</span>
                                <Pencil className="h-2.5 w-2.5 opacity-60" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                title={tooltip}
                                className="inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
                            >
                                <span>Beri Nilai</span>
                                {cloCount > 1 && <span className="opacity-75">({cloCount})</span>}
                            </button>
                        )
                    }
                />
            </div>
        )
    }

    const singleClo = assessment.assessmentClos[0]

    const handleSave = async (rawValue: string, moveNext: boolean) => {
        const trimmed = rawValue.trim().replace(',', '.')
        if (trimmed === '') {
            onCancelEdit()
            return
        }
        const parsed = Number(trimmed)
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
            toast({
                title: 'Nilai tidak valid',
                description: 'Masukkan angka antara 0 sampai 100.',
                variant: 'destructive',
            })
            return
        }

        const roundedScore = Math.round(parsed * 10) / 10
        setSaving(true)
        const res = await gradeSubmission(
            submission?.id,
            [{ cloId: singleClo.cloId, score: roundedScore }],
            submission?.feedback ?? '',
            undefined,
            student.id,
            assessment.id
        )
        setSaving(false)

        if (res.success) {
            const updatedCloScores: SummaryCloScore[] = [
                {
                    cloId: singleClo.cloId,
                    score: roundedScore,
                    clo: singleClo.clo,
                },
            ]
            setJustSaved(true)
            setTimeout(() => setJustSaved(false), 1400)
            onSaved({ score: roundedScore, cloScores: updatedCloScores }, moveNext)
        } else {
            toast({
                title: 'Gagal menyimpan nilai',
                description: res.error || 'Terjadi kesalahan saat menyimpan nilai.',
                variant: 'destructive',
            })
        }
    }

    if (isEditing) {
        return (
            <InlineGradeEditor
                key={`editor-${assessment.id}-${student.id}-${scoreLabel ?? 'none'}`}
                initialValue={scoreLabel ?? ''}
                saving={saving}
                onSave={(val, moveNext) => void handleSave(val, moveNext)}
                onCancel={onCancelEdit}
                dialogProps={dialogProps}
            />
        )
    }

    return (
        <div className="inline-flex items-center gap-1 flex-wrap">
            {isGraded ? (
                <button
                    type="button"
                    onClick={onStartEdit}
                    title={`Klik untuk edit nilai cepat (${singleClo.clo.code})`}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors cursor-pointer"
                >
                    <span>{scoreLabel}</span>
                    {justSaved ? (
                        <Check className="h-2.5 w-2.5 text-emerald-600" />
                    ) : (
                        <Pencil className="h-2.5 w-2.5 opacity-60" />
                    )}
                </button>
            ) : (
                <button
                    type="button"
                    onClick={onStartEdit}
                    title={`Klik untuk input nilai cepat (${singleClo.clo.code})`}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
                >
                    <span>Beri Nilai</span>
                </button>
            )}
            {justSaved && (
                <Badge
                    variant="outline"
                    className="text-[9px] px-1 py-0 h-4 bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                    Tersimpan
                </Badge>
            )}
        </div>
    )
}
