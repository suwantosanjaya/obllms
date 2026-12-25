export const GAMIFICATION_CONTENT = 'Otomatis dikonversi dari Poin Papan Peringkat Gamifikasi'
export const OFFLINE_CONTENT = 'Penilaian tanpa berkas (Offline/Lisan)'

export type SubmissionLinkKind =
    | 'gdrive'
    | 'gdocs'
    | 'gsheets'
    | 'gslides'
    | 'github'
    | 'youtube'
    | 'canva'
    | 'figma'
    | 'notion'
    | 'onedrive'
    | 'dropbox'
    | 'pdf'
    | 'web'

export type SubmissionLinkMeta = {
    url: string
    label: string
    host: string
    kind: SubmissionLinkKind
}

export type ExtractedSubmissionLinks = {
    urls: string[]
    links: SubmissionLinkMeta[]
    noteType: 'gamification' | 'offline' | 'text' | null
    rawText: string | null
}

export function isSafeHttpUrl(value: string | null | undefined): boolean {
    if (!value || typeof value !== 'string') return false
    const trimmed = value.trim()
    if (!trimmed) return false
    try {
        const parsed = new URL(trimmed)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
    } catch {
        return false
    }
}

export function getLinkMeta(rawUrl: string): SubmissionLinkMeta {
    const url = rawUrl.trim()
    try {
        const parsed = new URL(url)
        const host = parsed.hostname.replace(/^www\./i, '').toLowerCase()
        const path = parsed.pathname.toLowerCase()

        if (host.includes('docs.google.com')) {
            if (path.includes('/spreadsheets')) {
                return { url, label: 'Google Sheets', host, kind: 'gsheets' }
            }
            if (path.includes('/presentation')) {
                return { url, label: 'Google Slides', host, kind: 'gslides' }
            }
            return { url, label: 'Google Docs', host, kind: 'gdocs' }
        }
        if (host.includes('drive.google.com')) {
            return { url, label: 'Google Drive', host, kind: 'gdrive' }
        }
        if (host === 'github.com' || host.endsWith('.github.io')) {
            return { url, label: 'GitHub', host, kind: 'github' }
        }
        if (host.includes('youtube.com') || host === 'youtu.be') {
            return { url, label: 'YouTube', host, kind: 'youtube' }
        }
        if (host.includes('canva.com')) {
            return { url, label: 'Canva', host, kind: 'canva' }
        }
        if (host.includes('figma.com')) {
            return { url, label: 'Figma', host, kind: 'figma' }
        }
        if (host.includes('notion.so') || host.includes('notion.site')) {
            return { url, label: 'Notion', host, kind: 'notion' }
        }
        if (host.includes('onedrive.live.com') || host.includes('1drv.ms') || host.includes('sharepoint.com')) {
            return { url, label: 'OneDrive', host, kind: 'onedrive' }
        }
        if (host.includes('dropbox.com')) {
            return { url, label: 'Dropbox', host, kind: 'dropbox' }
        }
        if (path.endsWith('.pdf')) {
            return { url, label: 'Dokumen PDF', host, kind: 'pdf' }
        }
        return { url, label: host, host, kind: 'web' }
    } catch {
        return { url, label: 'Tautan', host: '', kind: 'web' }
    }
}

export function extractSubmissionLinks(
    submission?: { attachments?: string[] | null; content?: string | null } | null
): ExtractedSubmissionLinks {
    if (!submission) {
        return { urls: [], links: [], noteType: null, rawText: null }
    }

    const seen = new Set<string>()
    const urls: string[] = []

    const pushUrl = (candidate: string | null | undefined) => {
        if (!candidate) return
        const trimmed = candidate.trim()
        if (!isSafeHttpUrl(trimmed) || seen.has(trimmed)) return
        seen.add(trimmed)
        urls.push(trimmed)
    }

    if (Array.isArray(submission.attachments) && submission.attachments.length > 0) {
        for (const item of submission.attachments) {
            pushUrl(item)
        }
    }

    if (urls.length === 0 && submission.content) {
        pushUrl(submission.content)
    }

    let noteType: ExtractedSubmissionLinks['noteType'] = null
    let rawText: string | null = null

    if (urls.length === 0 && submission.content) {
        const trimmed = submission.content.trim()
        if (trimmed === GAMIFICATION_CONTENT) {
            noteType = 'gamification'
            rawText = trimmed
        } else if (trimmed === OFFLINE_CONTENT) {
            noteType = 'offline'
            rawText = trimmed
        } else if (trimmed.length > 0) {
            noteType = 'text'
            rawText = trimmed
        }
    }

    return {
        urls,
        links: urls.map(getLinkMeta),
        noteType,
        rawText,
    }
}

export function getSubmissionTimingStatus(
    submission: { submittedAt: string | Date } | null | undefined,
    dueDate: string | Date | null | undefined
): 'missing' | 'ontime' | 'late' {
    if (!submission) return 'missing'
    if (!dueDate) return 'ontime'
    return new Date(submission.submittedAt).getTime() > new Date(dueDate).getTime() ? 'late' : 'ontime'
}

export function formatScoreShort(score: number | null | undefined): string | null {
    if (score === null || score === undefined) return null
    return Number.isInteger(score) ? String(score) : String(Number(score.toFixed(2)))
}

export function buildCopyLinksText(
    entries: Array<{ nim: string | null; name: string; urls: string[] }>,
    includeIdentity: boolean
): string {
    const lines: string[] = []
    for (const entry of entries) {
        if (entry.urls.length === 0) continue
        if (includeIdentity) {
            const identity = entry.nim ? `${entry.nim} - ${entry.name}` : entry.name
            if (entry.urls.length === 1) {
                lines.push(`${identity}: ${entry.urls[0]}`)
            } else {
                lines.push(`${identity}:`)
                entry.urls.forEach((url, idx) => lines.push(`  ${idx + 1}. ${url}`))
            }
        } else {
            lines.push(...entry.urls)
        }
    }
    return lines.join('\n')
}
