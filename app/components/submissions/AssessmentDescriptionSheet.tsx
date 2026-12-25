'use client'

import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet'
import { ArrowRight, Calendar, FileText } from 'lucide-react'
import type { SummaryAssessment } from '@/app/actions/submissionSummaryActions'
import { formatDateTime, stripHtml } from '@/lib/utils'
import 'suneditor/dist/css/suneditor.min.css'

function getFormatBadge(format: string | null | undefined) {
    const normalized = (format || '').trim().toLowerCase()
    if (normalized === 'quiz') {
        return {
            label: 'Kuis Interaktif',
            className:
                'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
        }
    }
    if (normalized === 'offline') {
        return {
            label: 'Lisan / Offline',
            className:
                'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
        }
    }
    return {
        label: 'Unggah File / Link',
        className: 'bg-muted text-foreground border-border',
    }
}

export function AssessmentDescriptionSheet({
    assessment,
    trigger,
    onOpenDetail,
}: {
    assessment: SummaryAssessment
    trigger: React.ReactNode
    onOpenDetail?: () => void
}) {
    const [open, setOpen] = useState(false)
    const formatInfo = getFormatBadge(assessment.format)
    const hasDescription =
        typeof assessment.description === 'string' &&
        stripHtml(assessment.description).trim().length > 0

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>{trigger}</SheetTrigger>
            <SheetContent side="right" className="w-[95vw] sm:max-w-2xl overflow-y-auto p-0">
                <SheetHeader className="p-6 pb-5 border-b bg-muted/20">
                    <div className="pr-6 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary" className="text-[11px]">
                                {assessment.type}
                            </Badge>
                            <Badge variant="outline" className={`text-[11px] ${formatInfo.className}`}>
                                {formatInfo.label}
                            </Badge>
                            {assessment.isPublished ? (
                                <Badge
                                    variant="outline"
                                    className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                                >
                                    Dipublikasi
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                                    Draft
                                </Badge>
                            )}
                        </div>
                        <SheetTitle className="text-xl font-bold leading-snug">
                            {assessment.title}
                        </SheetTitle>
                        <SheetDescription className="flex items-center gap-1.5 text-xs">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>
                                Tenggat:{' '}
                                <strong className="text-foreground">
                                    {assessment.dueDate
                                        ? formatDateTime(assessment.dueDate, {
                                              dateStyle: 'long',
                                              timeStyle: 'short',
                                          })
                                        : 'Tidak ada tenggat'}
                                </strong>
                            </span>
                        </SheetDescription>
                    </div>
                </SheetHeader>

                <div className="p-6 space-y-6">
                    {/* CLO Mapping */}
                    <div className="space-y-2.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Pemetaan Capaian Pembelajaran (CLO)
                        </h4>
                        {assessment.assessmentClos.length > 0 ? (
                            <div className="space-y-2">
                                {assessment.assessmentClos.map((ac) => (
                                    <div
                                        key={ac.cloId}
                                        className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-3 flex items-start justify-between gap-3"
                                    >
                                        <div className="space-y-1 min-w-0">
                                            <div className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                                                {ac.clo.code}
                                            </div>
                                            <p className="text-xs text-muted-foreground leading-relaxed">
                                                {ac.clo.description}
                                            </p>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="shrink-0 text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30"
                                        >
                                            Bobot {ac.weight}%
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs italic text-muted-foreground">
                                Belum ada pemetaan CLO.
                            </p>
                        )}
                    </div>

                    {/* Description */}
                    <div className="space-y-2.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Deskripsi Penugasan
                        </h4>
                        {hasDescription ? (
                            <div
                                className="sun-editor-editable !bg-muted/20 !border !border-border !p-4 rounded-lg text-sm dark:text-slate-200 overflow-x-auto"
                                dangerouslySetInnerHTML={{ __html: assessment.description || '' }}
                            />
                        ) : (
                            <div className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">
                                <FileText className="h-7 w-7 mx-auto mb-2 opacity-30" />
                                <p className="text-xs italic">
                                    Belum ada deskripsi yang ditambahkan untuk tugas ini.
                                </p>
                            </div>
                        )}
                    </div>

                    {onOpenDetail && (
                        <div className="pt-2 border-t flex justify-end">
                            <Button
                                type="button"
                                size="sm"
                                className="gap-1.5"
                                onClick={() => {
                                    setOpen(false)
                                    onOpenDetail()
                                }}
                            >
                                Buka Detail Tugas Ini
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    )
}
