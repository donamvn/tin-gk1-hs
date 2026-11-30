// Dựng trang tĩnh (GitHub Pages) danh sách HS chưa hoàn thành bài giữa kì I — DỮ LIỆU MÃ HOÁ.
// node build.mjs <mã-xem>   (đọc build/data.json, ghi docs/index.html)
//
// Vì sao mã hoá: GitHub Pages là trang CÔNG KHAI. Danh sách tên học sinh (trẻ vị thành niên)
// kèm "chưa thi" không được đặt ở dạng đọc được. Trang chỉ chứa bản mã AES-256-GCM; khoá sinh
// từ mã xem bằng PBKDF2-SHA256 300k vòng; trình duyệt giải mã bằng WebCrypto. Chỉ giữ tối thiểu:
// họ tên, lớp, tình trạng (không ngày sinh, SĐT, tên đăng nhập).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { webcrypto as wc } from 'node:crypto'

const pass = process.argv[2]
if (!pass || pass.length < 6) throw new Error('Cần mã xem >= 6 ký tự: node build.mjs <mã>')
const d = JSON.parse(readFileSync('build/data.json', 'utf8'))
// Lớp thi hình thức khác — không thống kê (thầy chốt 30/11/2026).
const BO_LOP = new Set(['DT8A4', 'DT9A4'])
// Hồ sơ năm cũ 8A/8B/8C (2025-2026, nay 9A1–9A3): thầy không dạy 9A1–9A3 ⇒ bỏ (thầy chốt 30/11/2026).
d.lop = d.lop.filter((x) => !BO_LOP.has(x.lop) && x.nien_khoa === '2026-2027')
const LOP_GIU = new Set(d.lop.map((x) => x.lop))
d.hs = d.hs.filter((h) => LOP_GIU.has(h.l))
// Em đã nộp đơn xin kiểm tra bù (build/don.json: [{l:'DT7A2', t:'Họ tên'}]) ⇒ cờ dn = 1 (tô xanh).
let don = []
try { don = JSON.parse(readFileSync('build/don.json', 'utf8')) } catch { /* chưa có đơn */ }
const coDon = new Set(don.map((x) => `${x.l}|${x.t.normalize('NFC')}`))

// Tên lớp hiển thị: bỏ tiền tố trường "DT"; lớp 9 còn hồ sơ năm trước ghi rõ.
const tenLop = (l, nk) => (nk === '2025-2026' ? `${l} cũ (nay lớp 9)` : l.replace(/^DT(?=\d)/, ''))
const lop = d.lop.map((x) => ({
  lop: tenLop(x.lop, x.nien_khoa), khoi: x.g, siSo: x.si_so, chua: x.chua, goc: x.lop,
  don: d.hs.filter((h) => h.l === x.lop && coDon.has(`${h.l}|${h.t.normalize('NFC')}`)).length,
}))
const map = Object.fromEntries(d.lop.map((x) => [x.lop, tenLop(x.lop, x.nien_khoa)]))
const hs = d.hs.map((h) => ({ t: h.t, l: map[h.l] ?? h.l, s: h.s, ...(coDon.has(`${h.l}|${h.t.normalize('NFC')}`) ? { dn: 1 } : {}) }))
const soDon = hs.filter((h) => h.dn).length
if (soDon !== don.length) console.warn(`⚠️ ${don.length} đơn nhưng khớp ${soDon} em trong danh sách chưa thi`)
// Thứ tự: khối 6→9, lớp năm nay trước lớp "cũ"
lop.sort((a, b) => a.khoi - b.khoi || a.lop.localeCompare(b.lop, 'vi', { numeric: true }))
const payload = JSON.stringify({ capNhat: d.capNhat, lop, hs })

const salt = wc.getRandomValues(new Uint8Array(16))
const iv = wc.getRandomValues(new Uint8Array(12))
const base = await wc.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey'])
const key = await wc.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 300000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt'])
const ct = new Uint8Array(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(payload)))
const b64 = (u) => Buffer.from(u).toString('base64')
const blob = JSON.stringify({ s: b64(salt), i: b64(iv), c: b64(ct) })

const tpl = readFileSync('template.html', 'utf8')
mkdirSync('docs', { recursive: true })
writeFileSync('docs/index.html', tpl.replace('/*__DATA__*/null', blob))
writeFileSync('docs/robots.txt', 'User-agent: *\nDisallow: /\n')
writeFileSync('docs/.nojekyll', '')
console.log(`docs/index.html — ${hs.length} học sinh, ${lop.length} lớp, ${soDon} em đã nộp đơn, cập nhật ${d.capNhat}`)
