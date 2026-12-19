import { useEffect, useState } from 'react'
import { supabase, DESIGN_BUCKET } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import LichSuKhachHang from '@/components/common/LichSuKhachHang'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { vnd, num, dmy, dmyhm, DEPT_OF_STATUS, payStatus, PAYMENT_TYPE_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  ExternalLink, FileWarning, Paperclip, Download, Loader2, Receipt, ImageOff,
  HandCoins, Clock, CheckCircle2, Landmark, Banknote, Circle, Factory, Truck, PencilLine,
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
  const lastPay = [...pays].sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date))[0]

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={anGia
        ? 'max-h-[90vh] max-w-3xl overflow-y-auto'
        : 'h-[95vh] max-w-[98vw] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_440px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden'}>
        <div key={order.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 lg:overflow-y-auto lg:pr-2">
        {xem && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-sm text-sky-900">
            <History className="size-4" /> Đang xem đơn cũ của khách.
            <button type="button" onClick={() => setXem(null)}
              className="inline-flex items-center gap-1 font-semibold underline">
              <ArrowLeft className="size-4" /> Quay lại đơn #{goc.order_code}
            </button>
          </div>
        )}
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Đơn hàng #{order.order_code}
            <StatusBadge status={order.status} />
          </DialogTitle>
          <DialogDescription>
            Ngày lập {dmy(order.order_date)} · NVKD {order.sales?.full_name ?? '--'} ·
            Đang ở bộ phận: <b>{DEPT_OF_STATUS[order.status]}</b>
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
          <Field k="Đơn vị xuất hóa đơn" v={order.entity?.short_name ?? '--'} />
          <Field k="Khách hàng (tên gọi nội bộ)" v={order.customer_name} />
          <Field k="Địa chỉ giao hàng" v={order.customer_address} />
          <Field k="Điện thoại" v={order.customer_phone} />
          <Field k="Ngày giao dự kiến" v={order.estimated_delivery_date ? dmy(order.estimated_delivery_date) : 'Chưa có'} />
          <Field k="Duyệt lúc" v={order.approved_at ? dmyhm(order.approved_at) : 'Chưa duyệt'} />
        </div>

        {/* ----- Thong tin xuat hoa don: lay theo dang ky thue ----- */}
        <div className={cn('space-y-1.5 rounded-xl border p-4 text-sm',
          order.legal_name ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/50')}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Building2 className="size-3.5" /> Thông tin xuất hóa đơn
          </p>
          {order.customer_tax_code ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field k="Mã số thuế" v={order.customer_tax_code} />
                <Field k="Tên theo đăng ký thuế" v={order.legal_name} />
              </div>
              <Field k="Địa chỉ theo đăng ký thuế" v={order.legal_address} />
              {!order.legal_name && (
                <p className="flex items-center gap-1.5 pt-1 text-xs text-amber-800">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  Chưa tra cứu tên đăng ký. Mở Sửa đơn, bấm kính lúp cạnh ô mã số thuế.
                </p>
              )}
            </>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-amber-800">
              <AlertTriangle className="size-3.5 shrink-0" />
              Đơn chưa có mã số thuế — xuất hóa đơn sẽ vướng.
            </p>
          )}
        </div>

        {/* ----- File thiet ke Market ----- */}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Paperclip className="size-4" /> File thiết kế Market ({designs.length})
          </p>
          {designs.length ? (
            <div className="space-y-1.5">
              {designs.map(f => f.source === 'upload' ? (
                <button key={f.id} type="button" onClick={() => openUpload(f)}
                  className="flex w-full items-center gap-3 rounded-lg border p-2.5 text-left text-sm transition hover:bg-accent">
                  {busyId === f.id
                    ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
                    : <Download className="size-4 shrink-0 text-emerald-600" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.file_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      File tải lên{f.file_size ? ` · ${(f.file_size / 1048576).toFixed(1)}MB` : ''}
                    </p>
                    {f.note && <p className="truncate text-xs text-muted-foreground">Ghi chú: {f.note}</p>}
                  </div>
                </button>
              ) : (
                <a key={f.id} href={f.file_url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg border p-2.5 text-sm transition hover:bg-accent">
                  <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.file_name}</p>
                    <p className="truncate text-xs text-muted-foreground">{f.file_url}</p>
                    {f.note && <p className="truncate text-xs text-muted-foreground">Ghi chú: {f.note}</p>}
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-sm text-rose-700">
              <FileWarning className="size-4 shrink-0" /> Chưa có link thiết kế Market
            </p>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Ảnh</TableHead>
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
            {(order.order_items ?? []).sort((a, b) => a.line_no - b.line_no).map(it => (
              <TableRow key={it.id}>
                <TableCell>
                  {it.image_url ? (
                    <a href={it.image_url} target="_blank" rel="noopener noreferrer">
                      <img src={it.image_url} alt={it.item_name}
                        className="size-11 rounded-lg border object-cover transition hover:brightness-90" />
                    </a>
                  ) : (
                    <div className="flex size-11 items-center justify-center rounded-lg border border-dashed">
                      <ImageOff className="size-4 text-muted-foreground/50" />
                    </div>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs">{it.item_code || '--'}</TableCell>
                <TableCell className="min-w-[160px]">{it.item_name}</TableCell>
                <TableCell className="num text-right">{num(it.quantity, 3)}</TableCell>
                <TableCell>{it.unit}</TableCell>
                {!anGia && <>
                  <TableCell className="num text-right">{vnd(it.unit_price)}</TableCell>
                  <TableCell className="num text-right font-medium">{vnd(it.line_amount)}</TableCell>
                  <TableCell className="num text-right text-muted-foreground">{it.vat_rate}%</TableCell>
                </>}
                <TableCell className="whitespace-nowrap text-xs">
                  {it.delivery_date
                    ? dmy(it.delivery_date)
                    : <span className="text-muted-foreground">theo đơn</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {!anGia && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 rounded-xl border p-4 text-sm">
            <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Giá trị đơn hàng</p>
            <Row k="Cộng tiền hàng" v={vnd(order.subtotal)} />
            <Row k="Tiền thuế GTGT" v={vnd(order.vat_amount)} />
            <div className="my-1 h-px bg-border" />
            <Row k="Tổng thanh toán" v={vnd(order.total_amount)} bold />
          </div>

          <div className="space-y-2 rounded-xl border p-4 text-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Tình trạng thanh toán</p>
              <Badge className={pay.tone}>{pay.label}</Badge>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full transition-all ${pay.bar}`} style={{ width: `${pay.pct}%` }} />
            </div>
            <Row k="Đã thu" v={vnd(order.paid_amount)} className="text-emerald-600" />
            {deposit > 0 && <Row k="— trong đó đặt cọc" v={vnd(deposit)} className="text-muted-foreground" />}
            <Row k="Còn nợ" v={vnd(order.debt_amount)} bold
              className={order.debt_amount > 0 ? 'text-rose-600' : 'text-emerald-600'} />
            {lastPay && (
              <p className="pt-1 text-xs text-muted-foreground">
                Lần thu gần nhất: {dmy(lastPay.payment_date)} · {vnd(lastPay.amount)} đ
                {lastPay.method ? ` · ${lastPay.method}` : ''}
              </p>
            )}
            {!order.payments?.length && (
              <p className="pt-1 text-xs text-muted-foreground">Chưa phát sinh khoản thu nào.</p>
            )}
            {Number(order.pending_amount) > 0 && (
              <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                <Clock className="size-4 shrink-0" />
                Có <b className="num">{vnd(order.pending_amount)} đ</b> tiền về đã đối chiếu,
                <b> chờ Kế toán xác nhận</b> — chưa trừ vào công nợ.
              </p>
            )}
            {Number(order.deposit_expected) > 0 && !order.deposit_confirmed
              && Number(order.paid_amount) <= 0 && (
              <p className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50 p-2 text-xs text-sky-900">
                <HandCoins className="size-4 shrink-0" />
                Kinh doanh khai khách đã cọc <b className="num">{vnd(order.deposit_expected)} đ</b> —
                <b> chờ Kế toán xác nhận</b>, chưa vào sổ.
              </p>
            )}
          </div>
        </div>

        {/* ----- Lich su thu tien: ai thu, thu bang gi, ngay nao ----- */}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Receipt className="size-4" /> Lịch sử thu tiền ({pays.length})
          </p>

          {!pays.length ? (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              Chưa thu được đồng nào của đơn này.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="whitespace-nowrap">Ngày thu</TableHead>
                      <TableHead>Hình thức</TableHead>
                      <TableHead>Loại</TableHead>
                      <TableHead>Chứng từ / Nội dung</TableHead>
                      <TableHead>Người ghi</TableHead>
                      <TableHead className="text-right">Số tiền</TableHead>
                      <TableHead>Vào sổ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...pays]
                      .sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date))
                      .map(p => {
                        const tienMat = /tiền mặt|tien mat/i.test(p.method ?? '')
                        return (
                          <TableRow key={p.id}
                            className={cn(p.confirmed === false && 'bg-amber-50/60')}>
                            <TableCell className="whitespace-nowrap font-medium">
                              {dmy(p.payment_date)}
                            </TableCell>
                            <TableCell>
                              <span className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-medium',
                                tienMat
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-sky-200 bg-sky-50 text-sky-800')}>
                                {tienMat ? <Banknote className="size-3.5" /> : <Landmark className="size-3.5" />}
                                {p.method || 'Chuyển khoản'}
                              </span>
                              {p.bank_account && (
                                <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                                  {p.bank_account}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-muted-foreground">
                              {PAYMENT_TYPE_LABEL[p.payment_type] ?? p.payment_type}
                            </TableCell>
                            <TableCell className="max-w-[240px]">
                              {p.reference_no && (
                                <span className="block font-mono text-xs">{p.reference_no}</span>
                              )}
                              {(p.transfer_note || p.note) && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {p.transfer_note || p.note}
                                </span>
                              )}
                              {!p.reference_no && !p.transfer_note && !p.note && (
                                <span className="text-xs text-amber-700">Chưa có chứng từ</span>
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                              {p.nguoi_ghi?.full_name ?? '--'}
                            </TableCell>
                            <TableCell className={cn('num whitespace-nowrap text-right font-semibold',
                              Number(p.amount) < 0 ? 'text-rose-600' : 'text-emerald-700')}>
                              {vnd(p.amount)}
                            </TableCell>
                            <TableCell>
                              {p.confirmed === false
                                ? <Badge className="border-amber-200 bg-amber-50 text-amber-700">
                                    <Clock className="size-3" /> chờ Kế toán
                                  </Badge>
                                : <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                                    <CheckCircle2 className="size-3.5" /> đã vào sổ
                                  </span>}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </div>

              {/* Cong theo hinh thuc — nhin phat biet tien ve ngan hang bao nhieu, tien mat bao nhieu */}
              <div className="grid gap-2 sm:grid-cols-3">
                <TongHinhThuc icon={Landmark} nhan="Qua ngân hàng" tien={tongCK}
                  tone="border-sky-200 bg-sky-50 text-sky-900" />
                <TongHinhThuc icon={Banknote} nhan="Tiền mặt" tien={tongTM}
                  tone="border-amber-200 bg-amber-50 text-amber-900" />
                <TongHinhThuc icon={CheckCircle2} nhan="Tổng đã vào sổ" tien={Number(order.paid_amount)}
                  tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
              </div>
            </>
          )}
        </div>
        </>}

        {order.sua_sau_duyet_at && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            <PencilLine className="mt-0.5 size-4 shrink-0" />
            <span>
              Đơn này đã bị sửa <b>{order.so_lan_sua} lần</b> sau khi duyệt — lần gần nhất{' '}
              {dmyhm(order.sua_sau_duyet_at)}
              {order.nguoi_sua?.full_name ? ` bởi ${order.nguoi_sua.full_name}` : ''}.
              Xem chi tiết trong Nhật ký hệ thống.
            </span>
          </p>
        )}

        {/* ----- Duong di cua don hang ----- */}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Factory className="size-4" /> Tiến độ đơn hàng
          </p>
          <div className="grid gap-2 rounded-xl border p-3 sm:grid-cols-3 lg:grid-cols-6">
            {changDuong.map(c => (
              <div key={c.nhan} className="flex items-start gap-2">
                {c.moc
                  ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/40" />}
                <div className="min-w-0">
                  <p className={cn('text-xs font-medium', !c.moc && 'text-muted-foreground')}>{c.nhan}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.moc ? dmyhm(c.moc) : 'chưa'}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {order.estimated_delivery_date && !order.delivered_at && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Truck className="size-3.5" /> Sản xuất hẹn giao ngày{' '}
              <b>{dmy(order.estimated_delivery_date)}</b>
            </p>
          )}
        </div>

        {order.note && <p className="rounded-lg bg-muted/50 p-3 text-sm"><b>Ghi chú:</b> {order.note}</p>}
        {order.reject_reason && order.status === 'rejected' && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <b>Lý do trả lại:</b> {order.reject_reason}
          </p>
        )}

        {!xem && footer}
        </div>

        {!anGia && (
          <aside className="min-w-0 border-t pt-4 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
            <LichSuKhachHang order={goc} dangXem={order.id} onMo={o => setXem(o.id === goc.id ? null : o)} />
          </aside>
        )}
      </DialogContent>
    </Dialog>
  )
}

const TongHinhThuc = ({ icon: Icon, nhan, tien, tone }) => (
  <div className={`flex items-center gap-2.5 rounded-lg border p-2.5 ${tone}`}>
    <Icon className="size-4 shrink-0" />
    <div className="min-w-0">
      <p className="text-xs">{nhan}</p>
      <p className="num text-sm font-semibold">{vnd(tien)} đ</p>
    </div>
  </div>
)

const Field = ({ k, v }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><p className="font-medium">{v || '--'}</p></div>
)
const Row = ({ k, v, bold, className = '' }) => (
  <div className={`flex justify-between ${bold ? 'font-semibold' : ''} ${className}`}>
    <span className={bold ? '' : 'text-muted-foreground'}>{k}</span><span className="num">{v}</span>
  </div>
)
