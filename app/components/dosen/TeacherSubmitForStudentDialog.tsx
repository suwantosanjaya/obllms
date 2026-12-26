'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { submitAssessmentByTeacher } from '@/app/actions/assessmentActions'
import { useToast } from '@/hooks/use-toast'

/**
 * Dialog for lecturers to submit or update an assignment link on behalf of a student
 * (e.g., when late self-submission is disabled or a previous link is inaccessible).
 */
export function TeacherSubmitForStudentDialog({
    assessmentId,
    studentId,
    studentName,
    assessmentTitle,
    existingUrls,
    isEdit = false,
    triggerButton,
    onSuccess,
}: {
    assessmentId: string
    studentId: string
    studentName: string
    assessmentTitle: string
    existingUrls?: string[]
    isEdit?: boolean
    triggerButton?: React.ReactNode
    onSuccess?: () => void
}) {
    const router = useRouter()
    const { toast } = useToast()
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [urls, setUrls] = useState<string[]>(
        existingUrls && existingUrls.length > 0 ? existingUrls : ['']
    )
    const [note, setNote] = useState('')
    const [preserveSubmittedAt, setPreserveSubmittedAt] = useState(true)

    const addUrlField = () => setUrls((prev) => [...prev, ''])

    const removeUrlField = (index: number) => {
        setUrls((prev) => {
            const next = [...prev]
            next.splice(index, 1)
            return next.length > 0 ? next : ['']
        })
    }

    const updateUrl = (index: number, value: string) => {
        setUrls((prev) => {
            const next = [...prev]
            next[index] = value
            return next
        })
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        setLoading(true)
        setError('')

        const validUrls = urls.map((u) => u.trim()).filter(Boolean)
        if (validUrls.length === 0) {
            setError('Masukkan setidaknya satu URL tugas.')
            setLoading(false)
            return
        }

        const res = await submitAssessmentByTeacher(
            assessmentId,
            studentId,
            validUrls,
            note,
            isEdit ? preserveSubmittedAt : false
        )

        if (res.success) {
            toast({
                title: isEdit ? 'Link tugas diperbarui' : 'Tugas berhasil diinputkan',
                description: isEdit
                    ? `Link pengumpulan ${studentName} telah diperbarui dan link lama disimpan ke riwayat.`
                    : `Pengumpulan untuk ${studentName} telah disimpan.`,
            })
            setOpen(false)
            setNote('')
            router.refresh()
            onSuccess?.()
        } else {
            setError(res.error || 'Gagal menyimpan pengumpulan mahasiswa.')
        }

        setLoading(false)
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(isOpen) => {
                setOpen(isOpen)
                if (isOpen) {
                    setError('')
                    setPreserveSubmittedAt(true)
                    setUrls(
                        existingUrls && existingUrls.length > 0
                            ? existingUrls
                            : ['']
                    )
                }
            }}
        >
            <DialogTrigger asChild>
                {triggerButton || (
                    <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                        {isEdit ? (
                            <>
                                <Pencil className="h-3.5 w-3.5" />
                                Edit Link
                            </>
                        ) : (
                            <>
                                <Upload className="h-3.5 w-3.5" />
                                Input Tugas
                            </>
                        )}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? 'Edit Link Tugas Mahasiswa' : 'Input Tugas Mahasiswa'}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? <>Memperbarui link tugas <span className="font-medium text-foreground">{assessmentTitle}</span> milik <span className="font-medium text-foreground">{studentName}</span>. Link sebelumnya akan tersimpan di riwayat.</>
                                : <>Menginputkan pengumpulan tugas <span className="font-medium text-foreground">{assessmentTitle}</span> atas nama <span className="font-medium text-foreground">{studentName}</span>.</>}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-3 py-4">
                        <div className="space-y-2">
                            <Label>Link URL Tugas</Label>
                            {urls.map((url, index) => (
                                <div key={index} className="flex items-center gap-2">
                                    <Label htmlFor={`teacher-fileUrl-${index}`} className="sr-only">
                                        URL Tugas {index + 1}
                                    </Label>
                                    <Input
                                        id={`teacher-fileUrl-${index}`}
                                        value={url}
                                        onChange={(e) => updateUrl(index, e.target.value)}
                                        placeholder="https://docs.google.com/..."
                                        className="flex-1"
                                        type="url"
                                        required={index === 0}
                                    />
                                    {urls.length > 1 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => removeUrlField(index)}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-500" />
                                        </Button>
                                    )}
                                </div>
                            ))}
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addUrlField}
                                className="mt-1 w-fit"
                            >
                                <Plus className="mr-2 h-4 w-4" /> Tambah Link Lainnya
                            </Button>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="teacher-submit-note">Catatan (Opsional)</Label>
                            <Textarea
                                id="teacher-submit-note"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder={
                                    isEdit
                                        ? 'Contoh: Link sebelumnya private/tidak dapat diakses, diganti dengan link baru'
                                        : 'Contoh: Dikirim via email/WA setelah tenggat waktu'
                                }
                                rows={2}
                            />
                        </div>

                        {isEdit && (
                            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none pt-1">
                                <input
                                    type="checkbox"
                                    checked={preserveSubmittedAt}
                                    onChange={(e) => setPreserveSubmittedAt(e.target.checked)}
                                    className="h-4 w-4 rounded border-input accent-primary"
                                />
                                <span>
                                    Pertahankan waktu pengumpulan awal (status tepat waktu/terlambat tidak berubah)
                                </span>
                            </label>
                        )}

                        {error && <p className="text-red-500 text-sm">{error}</p>}
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={loading}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading
                                ? 'Menyimpan...'
                                : isEdit
                                  ? 'Simpan Perubahan'
                                  : 'Simpan Pengumpulan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
