import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { StatusBadge } from '@/components/ui/badge'
import { vnd, num, dmy } from '@/lib/format'
import { cn } from '@/lib/utils'
import { History, Loader2 } from 'lucide-react'

// Moi don khach da dat: lay hang gi, tra bao nhieu, con no bao nhieu.
// Kinh doanh chi thay cac don cua minh (RLS orders_select), Giam doc / Ke toan thay het.
export default function LichSuKhachHang({ order }) {
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let q = supabase.from('orders')
      .select(`id, order_code, order_date, status, total_amount, paid_amount, debt_amount,
        order_items ( id, line_no, item_name, quantity, unit ),
        payments ( id, payment_date, amount, method, confirmed )`)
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

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <History className="size-4" /> Lịch sử mua hàng của khách ({rows.length} đơn)
      </p>

      <div className="grid grid-cols-3 gap-2 text-sm">
        <O nhan="Tổng đã mua" tien={tong('total_amount')} />
        <O nhan="Đã trả" tien={tong('paid_amount')} className="text-emerald-700" />
        <O nhan="Còn nợ" tien={tong('debt_amount')}
          className={tong('debt_amount') > 0 ? 'text-rose-600' : 'text-emerald-700'} />
      </div>

      <div className="max-h-80 space-y-2 overflow-y-auto">
        {rows.map(o => {
          const laDonNay = o.id === order.id
          const pays = [...(o.payments ?? [])].filter(p => p.confirmed !== false)
            .sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date))
          return (
            <div key={o.id} className={cn('rounded-xl border p-3 text-sm', laDonNay && 'border-primary/40 bg-primary/5')}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-medium">#{o.order_code}</span>
                <span className="text-muted-foreground">{dmy(o.order_date)}</span>
                <StatusBadge status={o.status} />
                {laDonNay && <span className="text-xs text-primary">(đơn đang xem)</span>}
                <span className="num ml-auto">{vnd(o.total_amount)} đ</span>
                <span className={cn('num font-semibold', Number(o.debt_amount) > 0 ? 'text-rose-600' : 'text-emerald-600')}>
                  {Number(o.debt_amount) > 0 ? `nợ ${vnd(o.debt_amount)}` : 'đã trả đủ'}
                </span>
              </div>
              <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                {[...(o.order_items ?? [])].sort((a, b) => a.line_no - b.line_no).map(it => (
                  <li key={it.id}>{it.item_name} — {num(it.quantity, 3)} {it.unit}</li>
                ))}
              </ul>
              {pays.length > 0 && (
                <p className="mt-1 text-xs text-emerald-700">
                  Đã thu: {pays.map(p => `${dmy(p.payment_date)} ${vnd(p.amount)} đ${p.method ? ` (${p.method})` : ''}`).join(' · ')}
                </p>
              )}
            </div>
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
