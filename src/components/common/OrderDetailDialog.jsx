import { useEffect, useState } from 'react'
import { supabase, DESIGN_BUCKET } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import LichSuKhachHang from '@/components/common/LichSuKhachHang'
import XemTruocFile, { chonHinhDaiDien } from '@/components/common/XemTruocFile'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { vnd, num, dmy, dmyhm, DEPT_OF_STATUS, payStatus, PAYMENT_TYPE_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  ExternalLink, FileWarning, Paperclip, Download, Loader2, Receipt, ImageOff,
  HandCoins, Clock, CheckCircle2, Landmark, Banknote, Circle, Truck, PencilLine,
  Building2, AlertTriangle, History, ArrowLeft
} from 'lucide-react'

export default function OrderDetailDialog({ order: goc, open, onOpenChange, footer }) {
  const [busyId, setBusyId] = useState(null)
  const [xem, setXem] = useState(null)   // don cu dang mo tu lich su khach
  const { role } = useAuth()
  const anGia = role === 'production'   // nhan vien san xuat khong xem gia tien
  useEffect(() => setXem(null), [goc?.id, open])
  if (!goc) return null
  const order = xem ?? goc

  // File tai len nam trong Storage -> phai xin link co han 10 phut moi tai duoc
  const openUpload = async (f) => {
    setBusyId(f.id)
    const { data, error } = await supabase.storage
      .from(DESIGN_BUCKET).createSignedUrl(f.storage_path, 600)
    setBusyId(null)
    if (error) return toast.error('Không mở được file: ' + error.message)
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  const pay = payStatus(order)
  const pays = order.payments ?? []
  const deposit = pays.filter(p => p.payment_type === 'deposit')
                      .reduce((a, p) => a + Number(p.amount), 0)

  // Tien ve theo tung duong — chi tinh khoan da vao so
  const daVaoSo = pays.filter(p => p.confirmed !== false)
  const laTienMat = p => /tiền mặt|tien mat/i.test(p.method ?? '')
  const tongTM = daVaoSo.filter(laTienMat).reduce((a, p) => a + Number(p.amount), 0)
  const tongCK = daVaoSo.filter(p => !laTienMat(p)).reduce((a, p) => a + Number(p.amount), 0)

  // Cac moc don hang di qua
  const changDuong = [
    { nhan: 'Lập đơn',      moc: order.created_at },
    { nhan: 'Gửi duyệt',    moc: order.submitted_at },
    { nhan: 'Đã duyệt',     moc: order.approved_at },
    { nhan: 'Vào sản xuất', moc: order.production_started_at },
    { nhan: 'Xong hàng',    moc: order.completed_at },
    { nhan: 'Đã giao',      moc: order.delivered_at }
  ]

  // uu tien danh sach order_files; neu don cu chi co 1 link thi dung link do
  const designs = (order.order_files?.length
    ? [...order.order_files].sort((a, b) => a.line_no - b.line_no)
    : order.design_file_path
      ? [{ id: 'legacy', file_name: order.design_file_name || 'Link thiết kế', file_url: order.design_file_path }]
      : [])

  const hinhDau = chonHinhDaiDien(designs)   // chi can 1 hinh Market
  const items = [...(order.order_items ?? [])].sort((a, b) => a.line_no - b.line_no)
  const traSort = [...pays].sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Gon trong 1 man hinh: chi bang hang hoa / lich su tu cuon ben trong khung cua no */}
      <DialogContent className={cn('h-[95vh] gap-3 overflow-y-auto p-4',
        anGia ? 'max-w-5xl' : 'max-w-[98vw] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden')}>
        <div key={order.id} className="flex min-h-0 min-w-0 flex-col gap-3">
        {xem && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-sm text-sky-900">
            <History className="size-4" /> Đang xem đơn cũ của khách.
            <button type="button" onClick={() => setXem(null)}
              className="inline-flex items-center gap-1 font-semibold underline">
              <ArrowLeft className="size-4" /> Quay lại đơn #{goc.order_code}
            </button>
          </div>
        )}

        {/* ----- Dau trang + tien do ----- */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 pr-8">
          <DialogHeader className="space-y-0.5">
            <DialogTitle className="flex flex-wrap items-center gap-2">
              Đơn hàng #{order.order_code}
              <StatusBadge status={order.status} />
            </DialogTitle>
            <DialogDescription>
              Ngày lập {dmy(order.order_date)} · NVKD {order.sales?.full_name ?? '--'} ·
              Đang ở bộ phận: <b>{DEPT_OF_STATUS[order.status]}</b>
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {changDuong.map(c => (
              <div key={c.nhan} className="flex items-center gap-1" title={c.moc ? dmyhm(c.moc) : 'chưa'}>
                {c.moc
                  ? <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  : <Circle className="size-3.5 shrink-0 text-muted-foreground/40" />}
                <span className={cn('text-xs', c.moc ? 'font-medium' : 'text-muted-foreground')}>
                  {c.nhan}{c.moc && <span className="text-muted-foreground"> {dmy(c.moc)}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Ben trai: thong tin + hang hoa + thu tien · ben phai: cot Market cao de hinh to */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(240px,26%)] xl:grid-rows-[minmax(0,1fr)]">
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
        <div className="grid shrink-0 gap-3 md:grid-cols-2">
          {/* ----- Khach hang + xuat hoa don ----- */}
          <div className="space-y-2 rounded-xl border bg-muted/30 p-3 text-sm">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <Field k="Khách hàng" v={order.customer_name} />
              <Field k="Điện thoại" v={order.customer_phone} />
              <div className="col-span-2"><Field k="Địa chỉ giao hàng" v={order.customer_address} /></div>
              <Field k="Giao dự kiến" v={order.estimated_delivery_date ? dmy(order.estimated_delivery_date) : 'Chưa có'} />
              <Field k="Duyệt lúc" v={order.approved_at ? dmyhm(order.approved_at) : 'Chưa duyệt'} />
            </div>
            <div className={cn('space-y-1 rounded-lg border px-2.5 py-2 text-xs',
              order.legal_name ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60')}>
              <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-muted-foreground">
                <Building2 className="size-3.5" /> Xuất hóa đơn · {order.entity?.short_name ?? '--'}
              </p>
              {order.customer_tax_code ? (
                <>
                  <p><span className="text-muted-foreground">MST</span> <b>{order.customer_tax_code}</b>
                    {order.legal_name && <> · {order.legal_name}</>}</p>
                  {order.legal_address && <p className="truncate text-muted-foreground" title={order.legal_address}>{order.legal_address}</p>}
                  {!order.legal_name && (
                    <p className="flex items-center gap-1.5 text-amber-800">
                      <AlertTriangle className="size-3.5 shrink-0" /> Chưa tra cứu tên đăng ký (Sửa đơn → kính lúp cạnh MST).
                    </p>
                  )}
                </>
              ) : (
                <p className="flex items-center gap-1.5 text-amber-800">
                  <AlertTriangle className="size-3.5 shrink-0" /> Đơn chưa có mã số thuế — xuất hóa đơn sẽ vướng.
                </p>
              )}
            </div>
          </div>

          {/* ----- Tien: gia tri don + thanh toan ----- */}
          {!anGia && (
            <div className="space-y-1.5 rounded-xl border p-3 text-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Giá trị & thanh toán</p>
                <Badge className={pay.tone}>{pay.label}</Badge>
              </div>
              <Row k="Cộng tiền hàng" v={vnd(order.subtotal)} />
              <Row k="Tiền thuế GTGT" v={vnd(order.vat_amount)} />
              <Row k="Tổng thanh toán" v={vnd(order.total_amount)} bold />
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full transition-all ${pay.bar}`} style={{ width: `${pay.pct}%` }} />
              </div>
              <Row k="Đã thu" v={vnd(order.paid_amount)} className="text-emerald-600" />
              {deposit > 0 && <Row k="— trong đó đặt cọc" v={vnd(deposit)} className="text-muted-foreground" />}
              <Row k="Còn nợ" v={vnd(order.debt_amount)} bold
                className={order.debt_amount > 0 ? 'text-rose-600' : 'text-emerald-600'} />
              {Number(order.pending_amount) > 0 && (
                <p className="flex gap-1.5 rounded-md bg-amber-50 p-1.5 text-xs text-amber-900">
                  <Clock className="size-3.5 shrink-0" />
                  <span><b className="num">{vnd(order.pending_amount)} đ</b> tiền về chờ Kế toán xác nhận.</span>
                </p>
              )}
              {Number(order.deposit_expected) > 0 && !order.deposit_confirmed && Number(order.paid_amount) <= 0 && (
                <p className="flex gap-1.5 rounded-md bg-sky-50 p-1.5 text-xs text-sky-900">
                  <HandCoins className="size-3.5 shrink-0" />
                  <span>KD khai khách đã cọc <b className="num">{vnd(order.deposit_expected)} đ</b> — chờ Kế toán xác nhận.</span>
                </p>
              )}
            </div>
          )}

        </div>

        {/* ----- Hang hoa: tu cuon neu nhieu dong ----- */}
        <div className="min-h-[120px] flex-1 overflow-auto rounded-xl border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow>
                <TableHead className="w-12">Ảnh</TableHead>
                <TableHead>Mã hàng</TableHead>
                <TableHead>Tên hàng hóa</TableHead>
                <TableHead className="text-right">SL</TableHead>
                <TableHead>ĐVT</TableHead>
                {!anGia && <>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead className="text-right">Thành tiền</TableHead>
                  <TableHead className="text-right">VAT</TableHead>
                </>}
                <TableHead>Ngày giao</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(it => (
                <TableRow key={it.id}>
                  <TableCell className="py-1.5">
                    {it.image_url ? (
                      <a href={it.image_url} target="_blank" rel="noopener noreferrer">
                        <img src={it.image_url} alt={it.item_name}
                          className="size-9 rounded-md border object-cover transition hover:brightness-90" />
                      </a>
                    ) : (
                      <div className="flex size-9 items-center justify-center rounded-md border border-dashed">
                        <ImageOff className="size-3.5 text-muted-foreground/50" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="py-1.5 font-mono text-xs">{it.item_code || '--'}</TableCell>
                  <TableCell className="min-w-[160px] py-1.5">{it.item_name}</TableCell>
                  <TableCell className="num py-1.5 text-right">{num(it.quantity, 3)}</TableCell>
                  <TableCell className="py-1.5">{it.unit}</TableCell>
                  {!anGia && <>
                    <TableCell className="num py-1.5 text-right">{vnd(it.unit_price)}</TableCell>
                    <TableCell className="num py-1.5 text-right font-medium">{vnd(it.line_amount)}</TableCell>
                    <TableCell className="num py-1.5 text-right text-muted-foreground">{it.vat_rate}%</TableCell>
                  </>}
                  <TableCell className="whitespace-nowrap py-1.5 text-xs">
                    {it.delivery_date
                      ? dmy(it.delivery_date)
                      : <span className="text-muted-foreground">theo đơn</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* ----- Thu tien + ghi chu ----- */}
        <div className={cn('grid max-h-44 shrink-0 gap-3', !anGia && 'md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
          {!anGia && (
            <div className="min-h-0 overflow-auto rounded-xl border p-2.5 text-xs">
              <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                <Receipt className="size-4" /> Lịch sử thu tiền ({pays.length})
                {pays.length > 0 && (
                  <span className="ml-auto font-normal text-muted-foreground">
                    NH <b className="num text-sky-800">{vnd(tongCK)}</b> · TM <b className="num text-amber-800">{vnd(tongTM)}</b>
                  </span>
                )}
              </p>
              {!pays.length ? (
                <p className="text-muted-foreground">Chưa thu được đồng nào của đơn này.</p>
              ) : traSort.map(p => {
                const tienMat = /tiền mặt|tien mat/i.test(p.method ?? '')
                return (
                  <div key={p.id} className={cn('flex flex-wrap items-center gap-x-2 border-t py-1 first:border-t-0',
                    p.confirmed === false && 'bg-amber-50/60')}>
                    <span className="font-medium">{dmy(p.payment_date)}</span>
                    <span className="inline-flex items-center gap-1">
                      {tienMat ? <Banknote className="size-3.5 text-amber-700" /> : <Landmark className="size-3.5 text-sky-700" />}
                      {p.method || 'Chuyển khoản'}
                    </span>
                    <span className="text-muted-foreground">{PAYMENT_TYPE_LABEL[p.payment_type] ?? p.payment_type}</span>
                    {(p.reference_no || p.transfer_note || p.note) && (
                      <span className="max-w-[200px] truncate text-muted-foreground" title={p.transfer_note || p.note}>
                        {p.reference_no || p.transfer_note || p.note}
                      </span>
                    )}
                    <span className="text-muted-foreground">{p.nguoi_ghi?.full_name ?? ''}</span>
                    <span className={cn('num ml-auto font-semibold', Number(p.amount) < 0 ? 'text-rose-600' : 'text-emerald-700')}>
                      {vnd(p.amount)}
                    </span>
                    {p.confirmed === false
                      ? <span className="text-amber-700">chờ KT</span>
                      : <CheckCircle2 className="size-3.5 text-emerald-600" />}
                  </div>
                )
              })}
            </div>
          )}

          <div className="min-h-0 space-y-1.5 overflow-auto text-xs">
            {order.estimated_delivery_date && !order.delivered_at && (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Truck className="size-3.5" /> Sản xuất hẹn giao ngày <b>{dmy(order.estimated_delivery_date)}</b>
              </p>
            )}
            {order.note && <p className="rounded-lg bg-muted/50 p-2"><b>Ghi chú:</b> {order.note}</p>}
            {order.reject_reason && order.status === 'rejected' && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700">
                <b>Lý do trả lại:</b> {order.reject_reason}
              </p>
            )}
            {order.sua_sau_duyet_at && (
              <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-900">
                <PencilLine className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Đã sửa <b>{order.so_lan_sua} lần</b> sau khi duyệt — gần nhất {dmyhm(order.sua_sau_duyet_at)}
                  {order.nguoi_sua?.full_name ? ` bởi ${order.nguoi_sua.full_name}` : ''}. Xem Nhật ký hệ thống.
                </span>
              </p>
            )}
          </div>
        </div>

        </div>

        {/* ----- File thiet ke Market: 1 hinh + danh sach file ----- */}
        <div className="min-w-0 space-y-1.5 rounded-xl border p-3 text-sm xl:min-h-0 xl:overflow-y-auto">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
            <Paperclip className="size-3.5" /> File Market ({designs.length})
          </p>
          {hinhDau && <XemTruocFile f={hinhDau} nho />}
          {designs.length ? designs.map(f => f.source === 'upload' ? (
            <button key={f.id} type="button" onClick={() => openUpload(f)} title={f.note || f.file_name}
              className="flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left text-xs transition hover:bg-accent">
              {busyId === f.id
                ? <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                : <Download className="size-3.5 shrink-0 text-emerald-600" />}
              <span className="min-w-0 flex-1 truncate font-medium">{f.file_name}</span>
              {f.file_size ? <span className="shrink-0 text-muted-foreground">{(f.file_size / 1048576).toFixed(1)}MB</span> : null}
            </button>
          ) : (
            <a key={f.id} href={f.file_url} target="_blank" rel="noopener noreferrer" title={f.note || f.file_url}
              className="flex items-center gap-2 rounded-md border px-2 py-1 text-xs transition hover:bg-accent">
              <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate font-medium">{f.file_name}</span>
            </a>
          )) : (
            <p className="flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs text-rose-700">
              <FileWarning className="size-3.5 shrink-0" /> Chưa có link thiết kế Market
            </p>
          )}
        </div>
        </div>

        {!xem && footer && <div className="shrink-0">{footer}</div>}
        </div>

        {!anGia && (
          <aside className="min-w-0 border-t pt-3 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
            <LichSuKhachHang order={goc} dangXem={order.id} onMo={o => setXem(o.id === goc.id ? null : o)} />
          </aside>
        )}
      </DialogContent>
    </Dialog>
  )
}

const Field = ({ k, v }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><p className="font-medium">{v || '--'}</p></div>
)
const Row = ({ k, v, bold, className = '' }) => (
  <div className={`flex justify-between ${bold ? 'font-semibold' : ''} ${className}`}>
    <span className={bold ? '' : 'text-muted-foreground'}>{k}</span><span className="num">{v}</span>
  </div>
)
