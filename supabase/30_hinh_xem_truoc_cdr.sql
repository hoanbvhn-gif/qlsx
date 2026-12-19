-- ============================================================
-- 30_hinh_xem_truoc_cdr.sql
-- Hinh xem truoc net cho file CorelDRAW (.cdr) tai len.
-- ------------------------------------------------------------
-- Rô-bốt GitHub Actions (.github/workflows/hinh-cdr.yml) cu vai phut
-- tim file .cdr moi, chuyen thanh hinh SVG (nhe ~30KB) va luu vao
-- designs/previews/<id file>.svg, roi ghi duong dan vao preview_path.
-- Hinh xem truoc KHONG bi don khi don hang tat toan, nen don cu van co hinh.
-- Chay 1 lan trong SQL Editor (sau 29).
-- ============================================================

alter table public.order_files
  add column if not exists preview_path   text,
  add column if not exists preview_status text,          -- null = cho tao · 'ok' · 'loi'
  add column if not exists preview_at     timestamptz;

comment on column public.order_files.preview_path is
  'Hinh SVG xem truoc (trong bucket designs) do ro-bot tao tu file .cdr.';
comment on column public.order_files.preview_status is
  'null = chua tao, ok = da co hinh, loi = file khong doc duoc (dung anh thu nho san trong file).';
