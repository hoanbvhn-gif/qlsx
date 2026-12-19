import { useEffect, useState } from 'react'
import { supabase, DESIGN_BUCKET } from '@/lib/supabase'
import { loaiXemTruoc, anhDrive, anhTuCdr } from '@/lib/xemTruoc'
import { tachMau } from '@/lib/tachMau'
import { cn } from '@/lib/utils'
import { ImageIcon, Loader2 } from 'lucide-react'

const daTai = new Map()              // duong dan -> [{ loai, src }]: mo lai don khong tai lai
const TU_DONG_TOI_DA = 20 * 1048576  // .cdr loi lon hon 20MB thi bam moi tai anh nho, do ton dung luong mang

const kyHieu = f => f.preview_path || f.storage_path
const loaiFile = f => loaiXemTruoc(f.file_name || f.storage_path)
// .cdr da duoc ro-bot (scripts/tao-hinh-cdr.mjs) ve thanh hinh net
const coHinhNet = f => loaiFile(f) === 'cdr' && !!f.preview_path
// .cdr moi tai len, ro-bot chua chay toi (tam hien anh thu nho trong file)
const choRoBot = f => loaiFile(f) === 'cdr' && !f.preview_path && f.preview_status !== 'loi'

const linkKy = async (path) => {
  const { data, error } = await supabase.storage.from(DESIGN_BUCKET).createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

async function layHinh(f) {
  if (coHinhNet(f)) {
    const res = await fetch(await linkKy(f.preview_path))
    if (!res.ok) return null
    const svg = await res.text()
    const cacMau = tachMau(svg) ?? [svg]
    return cacMau.map(s => ({ loai: 'anh', src: URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })) }))
  }
  const url = await linkKy(f.storage_path)
  if (loaiFile(f) !== 'cdr') return [{ loai: loaiFile(f), src: url }]
  // ro-bot khong doc duoc file -> dung tam anh thu nho 256px CorelDRAW cat san trong file
  const res = await fetch(url)
  if (!res.ok) return null
  const png = await anhTuCdr(await res.arrayBuffer())
  return png && [{ loai: 'anh', src: URL.createObjectURL(png) }]
}

const anhCuaLink = (url) => anhDrive(url) ?? (loaiXemTruoc(url?.split('?')[0]) === 'anh' ? url : null)

/** File nay co the hien hinh khong (de chon 1 file dai dien) */
export const coXemTruoc = (f) => f.source === 'upload'
  ? !!f.storage_path && !!loaiFile(f)
  : !!anhCuaLink(f.file_url)

/** Chon 1 file de hien hinh: anh, .cdr da ve net, PDF, link Drive; cuoi cung .cdr chua co hinh net */
const UU_TIEN = { anh: 0, cdrNet: 1, pdf: 2, link: 3, cdr: 4 }
const hang = f => UU_TIEN[f.source !== 'upload' ? 'link' : coHinhNet(f) ? 'cdrNet' : loaiFile(f)]
export const chonHinhDaiDien = (files) => files.filter(coXemTruoc).sort((a, b) => hang(a) - hang(b))[0]

/**
 * Hinh xem truoc cua 1 file Market. File .cdr co nhieu mau thi moi mau 1 hinh rieng.
 * Khong xem duoc thi khong hien gi.
 */
export default function XemTruocFile({ f, nho = false }) {
  const laUpload = f.source === 'upload' && !!f.storage_path
  const loai = laUpload ? loaiFile(f) : null
  const cho = laUpload && choRoBot(f)
  const thuCong = loai === 'cdr' && !coHinhNet(f) && Number(f.file_size) > TU_DONG_TOI_DA
  const [hinh, setHinh] = useState(() => laUpload ? daTai.get(kyHieu(f)) : null)
  const [dangTai, setDangTai] = useState(false)
  const [loi, setLoi] = useState(false)

  const tai = () => {
    if (!loai || daTai.has(kyHieu(f))) return
    setDangTai(true)
    layHinh(f).catch(() => null).then(h => {
      if (h?.length) { daTai.set(kyHieu(f), h); setHinh(h) } else setLoi(true)
      setDangTai(false)
    })
  }

  useEffect(() => { if (!thuCong) tai() }, [kyHieu(f)])   // eslint-disable-line react-hooks/exhaustive-deps

  // File dang link: chi Google Drive hoac link thang toi file anh
  if (!laUpload) {
    const src = anhCuaLink(f.file_url)
    return src && !loi ? <Anh src={src} ten={f.file_name} nho={nho} onError={() => setLoi(true)} /> : null
  }
  if (!loai || loi) return null
  // Trong luc cho ro-bot: hien ngay anh thu nho san trong file, kem dong bao
  if (cho) {
    return <div className="space-y-1.5">
      {hinh && <Anh src={hinh[0].src} ten={f.file_name} nho={nho} />}
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> {hinh ? 'Hình tạm — bản nét đang được tạo, mở lại đơn sau ít phút.' : 'Đang tải hình xem trước…'}
      </p>
    </div>
  }
  if (dangTai) {
    return <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <Loader2 className="size-3.5 animate-spin" /> Đang tải hình xem trước…
    </p>
  }
  if (!hinh) {
    return thuCong ? (
      <button type="button" onClick={tai}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs hover:bg-accent">
        <ImageIcon className="size-3.5" /> Tải hình xem trước ({(f.file_size / 1048576).toFixed(0)}MB)
      </button>
    ) : null
  }
  if (hinh[0].loai === 'pdf') {
    return <iframe src={hinh[0].src} title={f.file_name} className={`${nho ? 'h-44' : 'h-80'} w-full rounded-lg border bg-white`} />
  }
  if (hinh.length === 1) return <Anh src={hinh[0].src} ten={f.file_name} nho={nho} onError={() => setLoi(true)} />
  return (
    <div className="space-y-1.5">
      {hinh.map((h, i) => (
        <Anh key={h.src} src={h.src} ten={`${f.file_name} — mẫu ${i + 1}`} nho={nho} />
      ))}
    </div>
  )
}

// Hinh nho: re chuot vao thi hien hinh to giua hop don. Bam de mo tab moi.
function Anh({ src, ten, nho, onError }) {
  const [to, setTo] = useState(false)
  return (
    <>
      <a href={src} target="_blank" rel="noopener noreferrer" title={`${ten} — bấm để mở ở tab mới`}
        onMouseEnter={() => nho && setTo(true)} onMouseLeave={() => setTo(false)}
        className={cn('cursor-zoom-in overflow-hidden rounded-lg border bg-white transition hover:ring-2 hover:ring-primary/40',
          nho ? 'flex justify-center p-1.5' : 'block w-fit')}>
        <img src={src} alt={ten} onError={onError}
          className={cn('w-auto max-w-full object-contain', nho ? 'max-h-[34vh]' : 'max-h-72')} />
      </a>
      {to && (
        // fixed trong DialogContent (co transform) => nam giua hop don, khong che chuot
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-8">
          <img src={src} alt={ten}
            className="h-full max-h-[85vh] w-auto max-w-full rounded-xl border bg-white object-contain p-4 shadow-2xl" />
        </div>
      )}
    </>
  )
}
