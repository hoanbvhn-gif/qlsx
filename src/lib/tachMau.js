// Tach 1 ban ve SVG (tao tu file .cdr) thanh tung mau rieng, dua vao khoang trong giua cac mau.
// Chay trong trinh duyet: can getBBox nen phai gan tam SVG vao trang (an di) de do.

const GAP = 0.03        // 2 vung cach nhau < 3% kich thuoc ban ve thi coi la cung 1 mau
const NHO = 0.05        // vung nho hon 5% mau lon nhat (vd chu "10c") -> gan vao mau gan nhat
const KHUNG = 0.5       // vat bao > 50% ban ve la khung trang -> bo qua khi tach

const dienTich = b => (b.x2 - b.x1) * (b.y2 - b.y1)
const gop = (a, b) => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) })
const khoangCach = (a, b) => Math.hypot(
  Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))

/** Gom cac hop gan nhau thanh vung (thuan toan, khong can DOM) — xuat ra de tu kiem tra */
export function gomVung(hops) {
  if (!hops.length) return []
  const tong = hops.reduce(gop)
  const tongDT = dienTich(tong)
  let ds = hops.filter(b => dienTich(b) <= tongDT * KHUNG)
  if (!ds.length) return [tong]
  const ben = ds.reduce(gop)
  const gap = Math.max(ben.x2 - ben.x1, ben.y2 - ben.y1) * GAP

  let vung = ds.map(b => ({ ...b }))
  for (let doi = true; doi;) {
    doi = false
    for (let i = 0; i < vung.length; i++) {
      for (let j = i + 1; j < vung.length; j++) {
        if (khoangCach(vung[i], vung[j]) < gap) { vung[i] = gop(vung[i], vung[j]); vung.splice(j--, 1); doi = true }
      }
    }
  }

  const lonNhat = Math.max(...vung.map(dienTich))
  const lon = vung.filter(v => dienTich(v) > lonNhat * NHO)
  for (const v of vung.filter(v => dienTich(v) <= lonNhat * NHO)) {
    const i = lon.reduce((m, l, k) => khoangCach(v, l) < khoangCach(v, lon[m]) ? k : m, 0)
    lon[i] = gop(lon[i], v)
  }
  // Xep theo thu tu doc: tren xuong duoi, trai sang phai
  return lon.sort((a, b) => (a.y1 - b.y1) || (a.x1 - b.x1))
}

/** Lam sach SVG truoc khi gan vao trang: bo script / foreignObject / thuoc tinh on* */
function lamSach(root) {
  root.querySelectorAll('script, foreignObject').forEach(n => n.remove())
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name)
    }
  }
}

/** SVG text -> danh sach SVG text, moi mau 1 cai (it nhat 1). Null neu khong doc duoc. */
export function tachMau(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
  const goc = doc.documentElement
  if (goc.nodeName !== 'svg' || doc.querySelector('parsererror')) return null
  lamSach(goc)

  const hop = document.createElement('div')
  hop.style.cssText = 'position:absolute;left:-99999px;top:0;width:2000px;height:2000px;visibility:hidden'
  const svg = document.importNode(goc, true)
  hop.appendChild(svg)
  document.body.appendChild(hop)
  try {
    const veGoc = svg.getScreenCTM()?.inverse()
    const hops = [...svg.children].flatMap(el => {
      if (typeof el.getBBox !== 'function') return []
      const b = el.getBBox()
      if (!b.width && !b.height) return []
      // doi ve toa do cua ban ve (tinh ca transform cua tung vat)
      const m = veGoc && el.getScreenCTM() ? veGoc.multiply(el.getScreenCTM()) : null
      const diem = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
        .map(([x, y]) => m ? new DOMPoint(x, y).matrixTransform(m) : { x, y })
      return [{ x1: Math.min(...diem.map(p => p.x)), y1: Math.min(...diem.map(p => p.y)),
                x2: Math.max(...diem.map(p => p.x)), y2: Math.max(...diem.map(p => p.y)) }]
    })
    if (!hops.length) return null

    const ser = new XMLSerializer()
    return gomVung(hops).map(v => {
      const le = Math.max(v.x2 - v.x1, v.y2 - v.y1) * 0.02
      const w = v.x2 - v.x1 + 2 * le, h = v.y2 - v.y1 + 2 * le
      const ban = goc.cloneNode(true)
      ban.setAttribute('viewBox', `${v.x1 - le} ${v.y1 - le} ${w} ${h}`)
      ban.setAttribute('width', String(Math.round(w * 2)))
      ban.setAttribute('height', String(Math.round(h * 2)))
      return ser.serializeToString(ban)
    })
  } finally {
    hop.remove()
  }
}
