// Xem truoc file thiet ke Market ngay trong trinh duyet.

const duoi = (ten = '') => ten.toLowerCase().split('.').pop()

/** 'anh' | 'pdf' | 'cdr' | null — loai file trinh duyet ve duoc hinh */
export const loaiXemTruoc = (ten) => {
  const d = duoi(ten)
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(d)) return 'anh'
  if (['pdf', 'ai'].includes(d)) return 'pdf'
  if (d === 'cdr') return 'cdr'
  return null
}

/** Link Google Drive -> link anh thu nho (chi chay khi file chia se "ai co link deu xem duoc") */
export const anhDrive = (url = '') => {
  if (!/drive\.google\.com|docs\.google\.com/.test(url)) return null
  const id = url.match(/\/d\/([\w-]{20,})/)?.[1] ?? url.match(/[?&]id=([\w-]{20,})/)?.[1]
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : null
}

/**
 * File .cdr tu CorelDRAW X4 tro len la file ZIP, ben trong co san anh xem truoc
 * previews/thumbnail.png (hoac page1.png). Tra ve Blob PNG, hoac null neu khong co.
 * shortcut: .cdr doi cu (truoc X4, dang RIFF) chua doc duoc anh — tra ve null.
 */
export async function anhTuCdr(buf) {
  const u8 = new Uint8Array(buf)
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  if (dv.getUint32(0, true) !== 0x04034b50) return null   // khong phai ZIP

  // Tim "End of central directory" o cuoi file
  let eocd = -1
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return null

  const soMuc = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  const muc = {}
  const td = new TextDecoder()
  for (let n = 0; n < soMuc && dv.getUint32(p, true) === 0x02014b50; n++) {
    const kieuNen = dv.getUint16(p + 10, true)
    const coNen = dv.getUint32(p + 20, true)
    const dl = dv.getUint16(p + 28, true), dx = dv.getUint16(p + 30, true), dc = dv.getUint16(p + 32, true)
    const offset = dv.getUint32(p + 42, true)
    muc[td.decode(u8.subarray(p + 46, p + 46 + dl))] = { kieuNen, coNen, offset }
    p += 46 + dl + dx + dc
  }

  const m = muc['previews/thumbnail.png'] ?? muc['previews/page1.png']
  if (!m) return null
  const dau = m.offset + 30 + dv.getUint16(m.offset + 26, true) + dv.getUint16(m.offset + 28, true)
  const data = u8.slice(dau, dau + m.coNen)
  if (m.kieuNen === 0) return new Blob([data], { type: 'image/png' })
  if (m.kieuNen !== 8) return null
  const giaiNen = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Blob([await new Response(giaiNen).arrayBuffer()], { type: 'image/png' })
}
