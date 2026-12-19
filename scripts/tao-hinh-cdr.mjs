// Ro-bot tao hinh xem truoc cho file CorelDRAW (.cdr) — chay trong GitHub Actions (hinh-cdr.yml).
// Can: cdr2xhtml (goi libcdr-tools), bien moi truong SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
// Moi lan chay: lam het cac file .cdr chua co hinh (tung dot 20 file, toi da ~15 phut)
// -> SVG -> designs/previews/<id>.svg -> ghi preview_path.
import { execFile } from 'node:child_process'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'

const chay = promisify(execFile)
const BUCKET = 'designs'

/**
 * cdr2xhtml tra ve trang XHTML, moi trang ve la 1 the <svg:svg>.
 * Lay trang dau, bo tien to "svg:" de thanh file .svg doc lap.
 * shortcut: chi lay trang 1 cua file nhieu trang — tach them neu Market hay de nhieu trang.
 */
export function xhtmlSangSvg(xhtml) {
  const m = xhtml.match(/<svg:svg[\s\S]*?<\/svg:svg>/)
  if (!m || !/<svg:(path|text|image|g)\b/.test(m[0])) return null
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + m[0]
    .replace(/<(\/?)svg:/g, '<$1')
    .replace('xmlns:svg=', 'xmlns=')
}

async function main(chiDem) {
  const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!URL_ || !KEY) throw new Error('Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong GitHub Secrets')
  // Khoa service_role kieu cu la JWT (eyJ...) thi gui ca Authorization; khoa moi sb_secret_... chi can apikey
  const H = { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) }

  const q = new URLSearchParams({
    select: 'id,file_name,storage_path',
    source: 'eq.upload',
    preview_status: 'is.null',
    file_deleted: 'eq.false',
    storage_path: 'not.is.null',
    or: '(file_name.ilike.*.cdr,storage_path.ilike.*.cdr)',
    order: 'created_at.desc',
    limit: '20'
  })
  const layDot = async () => {
    const res = await fetch(`${URL_}/rest/v1/order_files?${q}`, { headers: H })
    if (!res.ok) throw new Error(`Không đọc được order_files: ${res.status} ${await res.text()}`)
    return res.json()
  }
  let files = await layDot()
  if (chiDem) return console.log(files.length)

  const ghi = async (id, body) => {
    const r = await fetch(`${URL_}/rest/v1/order_files?id=eq.${id}`, {
      method: 'PATCH',
      headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ ...body, preview_at: new Date().toISOString() })
    })
    if (!r.ok) throw new Error(`Không ghi được order_files ${id}: ${r.status} ${await r.text()}`)
  }

  const hetGio = Date.now() + 15 * 60000   // con lai de lan chay sau lam tiep
  const thuMuc = await mkdtemp(join(tmpdir(), 'cdr-'))
  try {
    for (; files.length && Date.now() < hetGio; files = await layDot()) {
    console.log(`Đợt mới: ${files.length} file .cdr cần tạo hình`)
    for (const f of files) {
      try {
        const tai = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${encodeURI(f.storage_path)}`, { headers: H })
        if (!tai.ok) throw new Error(`tải file lỗi ${tai.status}`)
        const tep = join(thuMuc, `${f.id}.cdr`)
        await writeFile(tep, Buffer.from(await tai.arrayBuffer()))

        const { stdout } = await chay('cdr2xhtml', [tep], { maxBuffer: 64 * 1048576, timeout: 120000 })
        const svg = xhtmlSangSvg(stdout)
        if (!svg) throw new Error('libcdr không vẽ ra được hình')

        const duongDan = `previews/${f.id}.svg`
        const len = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${duongDan}`, {
          method: 'POST',
          headers: { ...H, 'Content-Type': 'image/svg+xml', 'x-upsert': 'true' },
          body: svg
        })
        if (!len.ok) throw new Error(`lưu hình lỗi ${len.status} ${await len.text()}`)

        await ghi(f.id, { preview_path: duongDan, preview_status: 'ok' })
        console.log(`✓ ${f.file_name} → ${duongDan} (${(svg.length / 1024).toFixed(0)}KB)`)
      } catch (e) {
        // Danh dau 'loi' de lan sau khong thu lai mai; app se dung anh thu nho san trong file
        console.log(`✗ ${f.file_name}: ${e.message}`)
        await ghi(f.id, { preview_status: 'loi' })
      }
    }
    }
  } finally {
    await rm(thuMuc, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chiDem = process.argv.includes('--dem')
  main(chiDem).catch(e => {
    // Che do dem: chua cai dat xong (thieu khoa / chua chay SQL) thi bao 0, khong lam do GitHub moi 10 phut
    if (chiDem) { console.error(`::warning::${e.message}`); console.log(0); return }
    console.error(e.message); process.exit(1)
  })
}
