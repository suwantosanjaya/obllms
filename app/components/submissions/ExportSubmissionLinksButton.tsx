'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Download, Loader2 } from 'lucide-react'
import ExcelJS from 'exceljs'
import { saveAs } from 'file-saver'
import type { SummaryAssessment, SummaryCourse, SummaryStudent } from '@/app/actions/submissionSummaryActions'
import {
    extractSubmissionLinks,
    formatScoreShort,
    getSubmissionTimingStatus,
} from '@/lib/submissionLinks'
import { formatDateTime, getLateDuration } from '@/lib/utils'

type DetailExportRow = {
    student: SummaryStudent
    submission: SummaryAssessment['submissions'][number] | null
}

type ExportSubmissionLinksButtonProps =
    | {
          mode: 'detail'
          course: SummaryCourse
          assessment: SummaryAssessment
          rows: DetailExportRow[]
      }
    | {
          mode: 'matrix'
          course: SummaryCourse
          assessments: SummaryAssessment[]
          students: SummaryStudent[]
      }

function sanitizeFileSegment(value: string) {
    return value
        .replace(/[^a-zA-Z0-9-_]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 60)
}

function applyHeaderStyle(cell: ExcelJS.Cell) {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    }
}

function applyBorder(cell: ExcelJS.Cell) {
    cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    }
}

export function ExportSubmissionLinksButton(props: ExportSubmissionLinksButtonProps) {
    const [isExporting, setIsExporting] = useState(false)

    const handleExport = async () => {
        setIsExporting(true)
        try {
            const workbook = new ExcelJS.Workbook()
            workbook.creator = 'OLIMS System'
            workbook.created = new Date()

            const courseLabel = `${props.course.subjectCode} - ${props.course.subjectTitle}`
            const classLabel = props.course.classCode || 'Reguler'
            const periodLabel = `${props.course.semester} ${props.course.academicYear}`
            const exportTime = formatDateTime(new Date(), { dateStyle: 'medium', timeStyle: 'short' })

            if (props.mode === 'detail') {
                const { course, assessment, rows } = props
                const extractedRows = rows.map((row) => ({
                    ...row,
                    extracted: extractSubmissionLinks(row.submission),
                    timing: getSubmissionTimingStatus(row.submission, assessment.dueDate),
                }))
                const maxLinks = Math.max(1, ...extractedRows.map((r) => r.extracted.links.length))

                const sheet = workbook.addWorksheet('Rangkuman Link Tugas', {
                    views: [{ state: 'frozen', ySplit: 7, xSplit: 3 }],
                })

                const totalCols = 7 + maxLinks
                sheet.mergeCells(1, 1, 1, totalCols)
                const titleCell = sheet.getCell(1, 1)
                titleCell.value = `Rangkuman Link Tugas Mahasiswa`
                titleCell.font = { size: 15, bold: true, color: { argb: 'FF0F172A' } }

                sheet.mergeCells(2, 1, 2, totalCols)
                sheet.getCell(2, 1).value = `Mata Kuliah: ${courseLabel} | Kelas: ${classLabel} | Periode: ${periodLabel}`
                sheet.getCell(2, 1).font = { size: 11, bold: true }

                sheet.mergeCells(3, 1, 3, totalCols)
                sheet.getCell(3, 1).value = `Dosen Pengampu: ${course.instructorName} | Tugas: ${assessment.title} (${assessment.type})`

                sheet.mergeCells(4, 1, 4, totalCols)
                sheet.getCell(4, 1).value = `Tenggat: ${assessment.dueDate ? formatDateTime(assessment.dueDate, { dateStyle: 'medium', timeStyle: 'short' }) : 'Tidak ada'} | Diekspor: ${exportTime}`

                const totalSubmitted = extractedRows.filter((r) => r.submission !== null).length
                const totalLate = extractedRows.filter((r) => r.timing === 'late').length
                sheet.mergeCells(5, 1, 5, totalCols)
                sheet.getCell(5, 1).value = `Ringkasan: ${totalSubmitted}/${extractedRows.length} mengumpulkan | ${totalLate} terlambat | ${extractedRows.length - totalSubmitted} belum mengumpulkan`
                sheet.getCell(5, 1).font = { italic: true, color: { argb: 'FF475569' } }

                const headers = [
                    'No',
                    'NIM',
                    'Nama Mahasiswa',
                    'Status',
                    'Keterangan Waktu',
                    ...Array.from({ length: maxLinks }, (_, i) => `Link Tugas ${i + 1}`),
                    'Nilai',
                    'Umpan Balik',
                ]

                const headerRow = sheet.getRow(7)
                headerRow.height = 28
                headers.forEach((text, index) => {
                    const cell = headerRow.getCell(index + 1)
                    cell.value = text
                    applyHeaderStyle(cell)
                })

                extractedRows.forEach((item, idx) => {
                    const row = sheet.getRow(8 + idx)
                    const statusLabel =
                        item.timing === 'missing'
                            ? 'Belum Mengumpulkan'
                            : item.submission?.score !== null && item.submission?.score !== undefined
                              ? item.timing === 'late'
                                  ? 'Dinilai (Terlambat)'
                                  : 'Dinilai'
                              : item.timing === 'late'
                                ? 'Terlambat'
                                : 'Tepat Waktu'

                    const lateDuration =
                        item.submission && assessment.dueDate
                            ? getLateDuration(item.submission.submittedAt, assessment.dueDate)
                            : null
                    const timeNote = item.submission
                        ? `${formatDateTime(item.submission.submittedAt, { dateStyle: 'short', timeStyle: 'short' })}${lateDuration ? ` (+${lateDuration})` : ''}`
                        : '-'

                    row.getCell(1).value = idx + 1
                    row.getCell(2).value = item.student.nim || '-'
                    row.getCell(3).value = item.student.name
                    row.getCell(4).value = statusLabel
                    row.getCell(5).value = timeNote

                    for (let i = 0; i < maxLinks; i++) {
                        const cell = row.getCell(6 + i)
                        const link = item.extracted.links[i]
                        if (link) {
                            cell.value = {
                                text: `${link.label} (${link.url})`,
                                hyperlink: link.url,
                            }
                            cell.font = { color: { argb: 'FF2563EB' }, underline: true, size: 10 }
                            cell.alignment = { vertical: 'middle', wrapText: true }
                        } else if (i === 0 && item.extracted.noteType === 'gamification') {
                            cell.value = 'Konversi Gamifikasi'
                            cell.font = { italic: true, color: { argb: 'FF7C3AED' }, size: 10 }
                        } else if (i === 0 && item.extracted.noteType === 'offline') {
                            cell.value = 'Offline / Lisan'
                            cell.font = { italic: true, color: { argb: 'FF64748B' }, size: 10 }
                        } else if (i === 0 && item.extracted.noteType === 'text' && item.extracted.rawText) {
                            cell.value = item.extracted.rawText
                            cell.alignment = { vertical: 'middle', wrapText: true }
                        } else {
                            cell.value = '-'
                            cell.alignment = { vertical: 'middle', horizontal: 'center' }
                        }
                    }

                    const scoreVal = formatScoreShort(item.submission?.score)
                    row.getCell(6 + maxLinks).value = scoreVal !== null ? Number(scoreVal) : '-'
                    row.getCell(7 + maxLinks).value = item.submission?.feedback || '-'

                    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(3).alignment = { vertical: 'middle', wrapText: true }
                    row.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(5).alignment = { vertical: 'middle', wrapText: true }
                    row.getCell(6 + maxLinks).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(7 + maxLinks).alignment = { vertical: 'middle', wrapText: true }

                    if (item.timing === 'missing') {
                        row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
                    } else if (item.timing === 'late') {
                        row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
                        row.getCell(4).font = { color: { argb: 'FF991B1B' }, bold: true, size: 10 }
                    } else {
                        row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }
                        row.getCell(4).font = { color: { argb: 'FF166534' }, bold: true, size: 10 }
                    }

                    for (let col = 1; col <= totalCols; col++) {
                        applyBorder(row.getCell(col))
                    }
                })

                sheet.getColumn(1).width = 6
                sheet.getColumn(2).width = 16
                sheet.getColumn(3).width = 28
                sheet.getColumn(4).width = 20
                sheet.getColumn(5).width = 24
                for (let i = 0; i < maxLinks; i++) {
                    sheet.getColumn(6 + i).width = 42
                }
                sheet.getColumn(6 + maxLinks).width = 10
                sheet.getColumn(7 + maxLinks).width = 30

                const buffer = await workbook.xlsx.writeBuffer()
                const fileName = `Link_Tugas_${sanitizeFileSegment(course.subjectCode)}_${sanitizeFileSegment(classLabel)}_${sanitizeFileSegment(assessment.title)}.xlsx`
                saveAs(
                    new Blob([buffer], {
                        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    }),
                    fileName
                )
            } else {
                const { course, assessments, students } = props

                // Sheet 1: Matrix View
                const matrixSheet = workbook.addWorksheet('Matriks Per Kelas', {
                    views: [{ state: 'frozen', ySplit: 6, xSplit: 3 }],
                })

                const totalCols = 3 + assessments.length
                matrixSheet.mergeCells(1, 1, 1, Math.max(4, totalCols))
                matrixSheet.getCell(1, 1).value = `Matriks Link Tugas Per Kelas`
                matrixSheet.getCell(1, 1).font = { size: 15, bold: true, color: { argb: 'FF0F172A' } }

                matrixSheet.mergeCells(2, 1, 2, Math.max(4, totalCols))
                matrixSheet.getCell(2, 1).value = `Mata Kuliah: ${courseLabel} | Kelas: ${classLabel} | Periode: ${periodLabel}`
                matrixSheet.getCell(2, 1).font = { size: 11, bold: true }

                matrixSheet.mergeCells(3, 1, 3, Math.max(4, totalCols))
                matrixSheet.getCell(3, 1).value = `Dosen Pengampu: ${course.instructorName} | Diekspor: ${exportTime}`

                matrixSheet.mergeCells(4, 1, 4, Math.max(4, totalCols))
                matrixSheet.getCell(4, 1).value = `Catatan: Untuk daftar lengkap seluruh multi-link dengan hyperlink terpisah, lihat sheet "Daftar Semua Link".`
                matrixSheet.getCell(4, 1).font = { italic: true, color: { argb: 'FF475569' } }

                const headerRow = matrixSheet.getRow(6)
                headerRow.height = 36
                ;['No', 'NIM', 'Nama Mahasiswa'].forEach((label, idx) => {
                    const cell = headerRow.getCell(idx + 1)
                    cell.value = label
                    applyHeaderStyle(cell)
                })
                assessments.forEach((a, idx) => {
                    const cell = headerRow.getCell(4 + idx)
                    cell.value = a.dueDate
                        ? `${a.title}\n(${formatDateTime(a.dueDate, { dateStyle: 'short' })})`
                        : a.title
                    applyHeaderStyle(cell)
                })

                students.forEach((student, sIdx) => {
                    const row = matrixSheet.getRow(7 + sIdx)
                    row.getCell(1).value = sIdx + 1
                    row.getCell(2).value = student.nim || '-'
                    row.getCell(3).value = student.name
                    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
                    row.getCell(3).alignment = { vertical: 'middle', wrapText: true }
                    applyBorder(row.getCell(1))
                    applyBorder(row.getCell(2))
                    applyBorder(row.getCell(3))

                    assessments.forEach((a, aIdx) => {
                        const cell = row.getCell(4 + aIdx)
                        const sub = a.submissions.find((s) => s.studentId === student.id) ?? null
                        const extracted = extractSubmissionLinks(sub)
                        const timing = getSubmissionTimingStatus(sub, a.dueDate)

                        if (!sub) {
                            cell.value = 'Belum'
                            cell.alignment = { vertical: 'middle', horizontal: 'center' }
                            cell.font = { color: { argb: 'FF94A3B8' }, size: 10 }
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
                        } else if (extracted.links.length > 0) {
                            const extra = extracted.links.length > 1 ? ` (+${extracted.links.length - 1})` : ''
                            const prefix = timing === 'late' ? '[Telat] ' : ''
                            cell.value = {
                                text: `${prefix}${extracted.links[0].label}${extra}`,
                                hyperlink: extracted.links[0].url,
                            }
                            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
                            cell.font = {
                                color: { argb: timing === 'late' ? 'FFDC2626' : 'FF2563EB' },
                                underline: true,
                                size: 10,
                            }
                            cell.fill = {
                                type: 'pattern',
                                pattern: 'solid',
                                fgColor: { argb: timing === 'late' ? 'FFFEF2F2' : 'FFF0FDF4' },
                            }
                        } else {
                            cell.value = extracted.noteType === 'gamification' ? 'Gamifikasi' : extracted.noteType === 'offline' ? 'Offline' : 'Terkumpul'
                            cell.alignment = { vertical: 'middle', horizontal: 'center' }
                            cell.fill = {
                                type: 'pattern',
                                pattern: 'solid',
                                fgColor: { argb: timing === 'late' ? 'FFFEF2F2' : 'FFF0FDF4' },
                            }
                        }
                        applyBorder(cell)
                    })
                })

                matrixSheet.getColumn(1).width = 6
                matrixSheet.getColumn(2).width = 16
                matrixSheet.getColumn(3).width = 28
                assessments.forEach((_, idx) => {
                    matrixSheet.getColumn(4 + idx).width = 24
                })

                // Sheet 2: Flat list of every single link for archiving/accreditation
                const flatSheet = workbook.addWorksheet('Daftar Semua Link', {
                    views: [{ state: 'frozen', ySplit: 1 }],
                })
                const flatHeaders = [
                    'No',
                    'Tugas',
                    'NIM',
                    'Nama Mahasiswa',
                    'Status',
                    'Label',
                    'Link Tugas',
                    'Waktu Kumpul',
                    'Nilai',
                ]
                const flatHeaderRow = flatSheet.getRow(1)
                flatHeaderRow.height = 26
                flatHeaders.forEach((h, i) => {
                    const cell = flatHeaderRow.getCell(i + 1)
                    cell.value = h
                    applyHeaderStyle(cell)
                })

                let flatRowNum = 2
                assessments.forEach((a) => {
                    students.forEach((student) => {
                        const sub = a.submissions.find((s) => s.studentId === student.id) ?? null
                        if (!sub) return
                        const extracted = extractSubmissionLinks(sub)
                        const timing = getSubmissionTimingStatus(sub, a.dueDate)
                        const statusText = timing === 'late' ? 'Terlambat' : 'Tepat Waktu'
                        const scoreVal = formatScoreShort(sub.score)
                        const submittedText = formatDateTime(sub.submittedAt, {
                            dateStyle: 'short',
                            timeStyle: 'short',
                        })

                        if (extracted.links.length > 0) {
                            extracted.links.forEach((link) => {
                                const row = flatSheet.getRow(flatRowNum)
                                row.getCell(1).value = flatRowNum - 1
                                row.getCell(2).value = a.title
                                row.getCell(3).value = student.nim || '-'
                                row.getCell(4).value = student.name
                                row.getCell(5).value = statusText
                                row.getCell(6).value = link.label
                                row.getCell(7).value = { text: link.url, hyperlink: link.url }
                                row.getCell(7).font = { color: { argb: 'FF2563EB' }, underline: true, size: 10 }
                                row.getCell(8).value = submittedText
                                row.getCell(9).value = scoreVal !== null ? Number(scoreVal) : '-'
                                for (let c = 1; c <= 9; c++) applyBorder(row.getCell(c))
                                flatRowNum++
                            })
                        } else {
                            const row = flatSheet.getRow(flatRowNum)
                            row.getCell(1).value = flatRowNum - 1
                            row.getCell(2).value = a.title
                            row.getCell(3).value = student.nim || '-'
                            row.getCell(4).value = student.name
                            row.getCell(5).value = statusText
                            row.getCell(6).value =
                                extracted.noteType === 'gamification'
                                    ? 'Gamifikasi'
                                    : extracted.noteType === 'offline'
                                      ? 'Offline/Lisan'
                                      : 'Teks'
                            row.getCell(7).value = extracted.rawText || '-'
                            row.getCell(8).value = submittedText
                            row.getCell(9).value = scoreVal !== null ? Number(scoreVal) : '-'
                            for (let c = 1; c <= 9; c++) applyBorder(row.getCell(c))
                            flatRowNum++
                        }
                    })
                })

                flatSheet.getColumn(1).width = 6
                flatSheet.getColumn(2).width = 28
                flatSheet.getColumn(3).width = 16
                flatSheet.getColumn(4).width = 26
                flatSheet.getColumn(5).width = 14
                flatSheet.getColumn(6).width = 16
                flatSheet.getColumn(7).width = 50
                flatSheet.getColumn(8).width = 20
                flatSheet.getColumn(9).width = 10

                const buffer = await workbook.xlsx.writeBuffer()
                const fileName = `Matriks_Link_Tugas_${sanitizeFileSegment(course.subjectCode)}_${sanitizeFileSegment(classLabel)}.xlsx`
                saveAs(
                    new Blob([buffer], {
                        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    }),
                    fileName
                )
            }
        } finally {
            setIsExporting(false)
        }
    }

    return (
        <Button onClick={handleExport} disabled={isExporting} variant="outline" size="sm" className="gap-2">
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isExporting ? 'Mengekspor...' : 'Export Excel (.xlsx)'}
        </Button>
    )
}
