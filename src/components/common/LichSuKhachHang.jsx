import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { ORDER_SELECT } from '@/hooks/useOrders'
import { StatusBadge } from '@/components/ui/badge'
import { vnd, num, dmy } from '@/lib/format'
import { cn } from '@/lib/utils'
import { History, Loader2, ChevronRight } from 'lucide-react'

const LOC = [
  { key: 'all',  nhan: 'Tất cả',      hop: () => true },
  { key: 'no',   nhan: 'Còn nợ',      hop: o => Number(o.debt_amount) > 0 },
  { key: 'xong', nhan: 'Đã trả đủ',   hop: o => Number(o.debt_amount) <= 0 }
]

// Moi don khach da chot: lay hang gi, tra bao nhieu, con no bao nhieu. Bam vao don de mo.
// Kinh doanh chi thay cac don cua minh (RLS orders_select), Giam doc / Ke toan thay het.
export default function LichSuKhachHang({ order, dangXem, onMo }) {
  const [rows, setRows] = useState(null)
  const [loc, setLoc] = useState('all')

  useEffect(() => {
    let q = supabase.from('orders').select(ORDER_SELECT)
      .not('status', 'in', '(draft,cancelled)')
      .order('order_date', { ascending: false })
    // don cu co the chua gan ma khach -> doi chieu theo ten
    q = order.customer_id ? q.eq('customer_id', order.customer_id) : q.eq('customer_name', order.customer_name)
    q.then(({ data }) => setRows(data ?? []))
  }, [order.id, order.customer_id, order.customer_name])

  if (!rows) {
    return <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Đang tải lịch sử khách hàng…
    </p>
  }

  const tong = k => rows.reduce((a, o) => a + Number(o[k] ?? 0), 0)
  const hienThi = rows.filter(LOC.find(l => l.key === loc).hop)

  return (
    <div className="space-y-3">
      <div className="pr-8">
        <p className="flex items-center gap-2 font-semibold">
          <History className="size-4" /> Lịch sử mua hàng của khách
        </p>
        <p className="text-xs text-muted-foreground">{order.customer_name} · {rows.length} đơn đã chốt</p>
      </div>

      <div className="grid grid-cols-3 gap-2 text-sm">
        <O nhan="Tổng đã mua" tien={tong('total_amount')} />
        <O nhan="Đã trả" tien={tong('paid_amount')} className="text-emerald-700" />
        <O nhan="Còn nợ" tien={tong('debt_amount')}
          className={tong('debt_amount') > 0 ? 'text-rose-600' : 'text-emerald-700'} />
      </div>

      <div className="flex gap-1.5">
        {LOC.map(l => (
          <button key={l.key} type="button" onClick={() => setLoc(l.key)}
            className={cn('rounded-full border px-3 py-1 text-xs font-medium transition',
              loc === l.key ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
            {l.nhan} ({rows.filter(l.hop).length})
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {!hienThi.length && (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Không có đơn nào.</p>
        )}
        {hienThi.map(o => {
          const no = Number(o.debt_amount) > 0
          const pays = (o.payments ?? []).filter(p => p.confirmed !== false)
            .sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date))
          return (
            <button key={o.id} type="button" onClick={() => onMo?.(o)}
              className={cn('block w-full rounded-xl border p-3 text-left text-sm transition hover:border-primary/50 hover:bg-muted/40',
                o.id === dangXem && 'border-primary bg-primary/5 ring-1 ring-primary/30')}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold">#{o.order_code}</span>
                <span className="text-xs text-muted-foreground">{dmy(o.order_date)}</span>
                <StatusBadge status={o.status} />
                {o.id === order.id && <span className="text-xs font-medium text-primary">đơn hiện tại</span>}
                <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </div>
              <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                {[...(o.order_items ?? [])].sort((a, b) => a.line_no - b.line_no).map(it => (
                  <li key={it.id} className="truncate">• {it.item_name} — {num(it.quantity, 3)} {it.unit}</li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between border-t pt-2">
                <span className="num">{vnd(o.total_amount)} đ</span>
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold',
                  no ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700')}>
                  {no ? `Còn nợ ${vnd(o.debt_amount)} đ` : 'Đã trả đủ'}
                </span>
              </div>
              {pays.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-xs text-emerald-700">
                  {pays.map(p => (
                    <li key={p.id}>✓ {dmy(p.payment_date)} · {vnd(p.amount)} đ{p.method ? ` · ${p.method}` : ''}</li>
                  ))}
                </ul>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const O = ({ nhan, tien, className = '' }) => (
  <div className="rounded-xl border p-2.5">
    <p className="text-xs text-muted-foreground">{nhan}</p>
    <p className={cn('num font-semibold', className)}>{vnd(tien)} đ</p>
  </div>
)
