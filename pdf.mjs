// Sinh PDF checklist theo dõi ĐƠN XIN KIỂM TRA BÙ giữa kì I (để thầy ghi chú bằng bút trên iPad).
// node pdf.mjs   (đọc build/data.json, ghi out/Checklist_don_kiem_tra_bu_GK1_Tin.pdf)
// Mỗi lớp một trang (lớp đông tự sang trang, đầu bảng lặp lại); trang bìa tổng hợp có liên kết tới từng lớp;
// PDF có mục lục (bookmark) để nhảy lớp nhanh trong Files / GoodNotes / Notability.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from '../video-on-tap-hk1/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'

const d = JSON.parse(readFileSync('build/data.json', 'utf8'))
const BO_LOP = new Set(['DT8A4', 'DT9A4']) // thi hình thức khác — không thống kê
// Hồ sơ năm cũ 8A/8B/8C (2025-2026, nay 9A1–9A3): thầy không dạy 9A1–9A3 ⇒ bỏ (thầy chốt 30/11/2026).
d.lop = d.lop.filter((x) => !BO_LOP.has(x.lop) && x.nien_khoa === '2026-2027')
const LOP_GIU = new Set(d.lop.map((x) => x.lop))
d.hs = d.hs.filter((h) => LOP_GIU.has(h.l))
let donDs = []
try { donDs = JSON.parse(readFileSync('build/don.json', 'utf8')) } catch { /* chưa có đơn */ }
const coDon = new Set(donDs.map((x) => `${x.l}|${x.t.normalize('NFC')}`))
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const tenLop = (l, nk) => (nk === '2025-2026' ? `${l} cũ (nay lớp 9)` : l.replace(/^DT(?=\d)/, ''))
const TT = { chua_vao: 'Chưa vào thi', bai_trang: 'Nộp bài trắng', chua_nop: 'Chưa nộp bài' }

// Danh sách lớp kiểu sổ điểm: xếp theo TÊN rồi mới đến họ đệm.
const coll = new Intl.Collator('vi', { sensitivity: 'base' })
const tenRieng = (t) => t.trim().split(/\s+/).pop()
const theoTen = (a, b) => coll.compare(tenRieng(a.t), tenRieng(b.t)) || coll.compare(a.t, b.t)

const lop = d.lop
  .map((x) => ({ goc: x.lop, ten: tenLop(x.lop, x.nien_khoa), khoi: x.g, siSo: x.si_so, cu: x.nien_khoa === '2025-2026' }))
  .sort((a, b) => a.khoi - b.khoi || a.cu - b.cu || a.ten.localeCompare(b.ten, 'vi', { numeric: true }))
for (const l of lop) {
  l.hs = d.hs.filter((h) => h.l === l.goc).map((h) => ({ ...h, dn: coDon.has(`${h.l}|${h.t.normalize('NFC')}`) })).sort(theoTen)
  l.don = l.hs.filter((h) => h.dn).length
}
const tongDon = lop.reduce((s, l) => s + l.don, 0)
const tong = lop.reduce((s, l) => s + l.hs.length, 0)
const anchor = (l) => 'lop-' + l.goc.toLowerCase()

const box = '<span class="box"></span>'
const boxTick = '<span class="box tick">✓</span>'
const HAN = `<div class="han">
  <div><small>HẠN NỘP ĐƠN</small><b>Thứ Hai 30/11/2026</b></div>
  <div><small>NGÀY KIỂM TRA BÙ</small><b>Thứ Ba 01/12/2026</b></div>
</div>`

const bia = `<section class="bia">
  <div class="truong">THCS Hồng Vân 2 – Phân hiệu Duyên Thái · Bộ môn Tin học</div>
  <h1>Checklist đơn xin kiểm tra bù<br><span>Giữa kì I – Tin học · Năm học 2026–2027</span></h1>
  ${HAN}
  <p class="mota">${tong} học sinh chưa hoàn thành bài kiểm tra ở ${lop.length} lớp (không tính 8A4, 9A4 — thi hình thức khác); <b class="xanh">${tongDon} em đã nộp đơn</b> (tô xanh, đã tích sẵn ô Nộp đơn).
  Mỗi lớp một trang — bấm tên lớp để nhảy tới. Đánh dấu ✓ vào ô khi học sinh <b>nộp đơn</b>,
  khi đơn <b>đủ chữ ký GVCN + phụ huynh</b>, và khi em <b>đã kiểm tra bù</b>.</p>
  <table class="tong">
    <thead><tr><th>Lớp</th><th>Sĩ số</th><th>Cần nộp đơn</th><th>Đã nộp</th><th>Đủ chữ ký</th><th>Đã thi bù</th><th>Ghi chú</th></tr></thead>
    <tbody>${lop.map((l) => `<tr><td><a href="#${anchor(l)}">${esc(l.ten)}</a></td><td class="so">${l.siSo}</td><td class="so"><b>${l.hs.length}</b></td><td class="so don">${l.don}</td><td></td><td></td><td></td></tr>`).join('')}
    <tr class="cong"><td>Cộng</td><td class="so">${lop.reduce((s, l) => s + l.siSo, 0)}</td><td class="so"><b>${tong}</b></td><td class="so don">${tongDon}</td><td></td><td></td><td></td></tr></tbody>
  </table>
</section>`

const trangLop = (l) => `<section class="lop" id="${anchor(l)}">
  <table class="ds">
    <thead>
      <tr><th colspan="7" class="dau">
        <div class="dong1">
          <h2>Lớp ${esc(l.ten)}</h2>
          <div class="dem">Chưa thi: <b>${l.hs.length}</b>/${l.siSo} &nbsp;·&nbsp; Đã nộp đơn: <b class="xanh">${l.don}</b> &nbsp;·&nbsp; Đã thi bù: <span class="o"></span></div>
        </div>
        <div class="dong2">Kiểm tra bù <b>Thứ Ba 01/12/2026, 00:00–23:59 trên iTin</b> · chỉ em đã nộp đơn (xanh) · 2 lượt · <a href="#muc-luc">↩ Về trang tổng hợp</a></div>
      </th></tr>
      <tr><th>TT</th><th>Họ và tên</th><th>Tình trạng</th><th>Nộp<br>đơn</th><th>Đủ chữ<br>ký</th><th>Đã thi<br>bù</th><th>Ghi chú</th></tr>
    </thead>
    <tbody>${l.hs.map((h, i) => `<tr${h.dn ? ' class="dn"' : ''}><td class="so">${i + 1}</td><td class="ten">${esc(h.t)}</td><td class="tt ${h.s}">${TT[h.s] ?? esc(h.s)}</td><td class="c">${h.dn ? boxTick : box}</td><td class="c">${box}</td><td class="c">${box}</td><td></td></tr>`).join('')}
    ${`<tr class="trong"><td></td><td></td><td></td><td class="c">${box}</td><td class="c">${box}</td><td class="c">${box}</td><td></td></tr>`.repeat(2)}</tbody>
  </table>
  ${l.hs.length <= 16 ? '<div class="ghichu"><b>Ghi chú của lớp</b></div>' : ''}
</section>`

const ghiChung = `<section class="lop"><h2 class="ghichung">Ghi chú chung</h2><div class="ke">${'<div></div>'.repeat(27)}</div></section>`

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Checklist đơn xin kiểm tra bù GK I – Tin học</title>
<style>
  @page { size: A4; margin: 11mm 10mm 13mm }
  * { box-sizing: border-box }
  body { margin: 0; font: 10.5pt/1.3 -apple-system, "Helvetica Neue", Arial, sans-serif; color: #172033 }
  a { color: #0b6b3a; text-decoration: none }
  .bia .truong { font-size: 10pt; color: #5b6475; letter-spacing: .3px }
  .bia h1 { margin: 6mm 0 5mm; font-size: 23pt; line-height: 1.15; color: #0b6b3a }
  .bia h1 span { font-size: 13pt; color: #172033; font-weight: 600 }
  .han { display: flex; gap: 4mm; margin-bottom: 5mm }
  .han div { flex: 1; border: 2px solid #d4380d; background: #fff4ef; border-radius: 3mm; padding: 2.5mm 4mm }
  .han small { display: block; font-size: 8.5pt; font-weight: 700; letter-spacing: 1px; color: #d4380d }
  .han b { font-size: 15pt; color: #a8071a }
  .mota { margin: 0 0 5mm; color: #3a4356 }
  table { width: 100%; border-collapse: collapse }
  th, td { border: 0.6pt solid #9aa3b5 }
  th { background: #e8f3ec; font-size: 9pt; font-weight: 700; padding: 1.2mm 1mm }
  .tong td { height: 8.2mm; padding: 0 2mm }
  .tong th:nth-child(1) { width: 40mm } .tong th:nth-child(2), .tong th:nth-child(3) { width: 18mm }
  .tong th:nth-child(4), .tong th:nth-child(5), .tong th:nth-child(6) { width: 19mm }
  .tong td a { font-weight: 700; white-space: nowrap }
  .tong .cong td { background: #f3f5f9; font-weight: 700 }
  .so { text-align: center }
  .lop { break-before: page }
  .ds th.dau { background: #fff; border: 0; padding: 0 0 2mm; text-align: left; font-weight: 400 }
  .dong1 { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5pt solid #0b6b3a; padding-bottom: 1.5mm }
  .dong1 h2 { margin: 0; font-size: 20pt; color: #0b6b3a }
  .dem { font-size: 10pt }
  .o { display: inline-block; width: 13mm; border-bottom: 0.8pt solid #172033; height: 4mm }
  .dong2 { margin-top: 1.5mm; font-size: 9pt; color: #a8071a }
  .dong2 a { color: #0b6b3a; float: right }
  .ds th:nth-child(1) { width: 8mm } .ds th:nth-child(2) { width: 57mm } .ds th:nth-child(3) { width: 20mm }
  .ds th:nth-child(4), .ds th:nth-child(5), .ds th:nth-child(6) { width: 14mm }
  .ds tbody td { height: 9.2mm; padding: 0 1.5mm; vertical-align: middle }
  .ds tbody tr:nth-child(even) td { background: #f7f9fc }
  .ten { font-weight: 600; font-size: 11pt }
  .tt { font-size: 8.5pt; color: #5b6475; white-space: nowrap } .tt.bai_trang { color: #ad6800; font-weight: 700 }
  .c { text-align: center }
  .box { display: inline-block; width: 5.5mm; height: 5.5mm; border: 1.2pt solid #172033; border-radius: 1mm; background: #fff; vertical-align: middle }
  .trong td { background: #fff !important }
  .ds tbody tr.dn td { background: #dcfce7 } .ds tbody tr.dn .ten { color: #14532d }
  .box.tick { background: #16a34a; border-color: #16a34a; color: #fff; font-weight: 900; font-size: 11pt; line-height: 5.2mm; text-align: center }
  .xanh, .don { color: #15803d; font-weight: 700 }
  tr { break-inside: avoid }
  .ghichu { margin-top: 4mm; border: 0.6pt solid #9aa3b5; border-radius: 2mm; min-height: 32mm; padding: 2mm 3mm; font-size: 9.5pt; color: #5b6475; break-inside: avoid }
  .ghichung { font-size: 20pt; color: #0b6b3a; border-bottom: 2.5pt solid #0b6b3a; padding-bottom: 1.5mm; margin: 0 0 2mm }
  .ke div { height: 9mm; border-bottom: 0.6pt solid #c9cfdb }
</style></head><body>
<div id="muc-luc">${bia}</div>
${lop.map(trangLop).join('\n')}
${ghiChung}
</body></html>`

mkdirSync('out', { recursive: true })
writeFileSync('out/checklist.html', html)
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' })
const p = await b.newPage()
await p.setContent(html, { waitUntil: 'load' })
const out = 'out/Checklist_don_kiem_tra_bu_GK1_Tin.pdf'
await p.pdf({
  path: out, format: 'A4', printBackground: true, preferCSSPageSize: true, tagged: true, outline: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font:7.5pt -apple-system,Arial;color:#8a93a5;padding:0 10mm;display:flex;justify-content:space-between"><span>Checklist đơn xin kiểm tra bù · Giữa kì I Tin học 2026–2027</span><span>Trang <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>',
})
await b.close()
console.log(`${out} — ${lop.length} lớp, ${tong} học sinh`)
