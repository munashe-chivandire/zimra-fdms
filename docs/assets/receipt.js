/* zimra-fdms — draws a fiscal receipt from data/receipt.json */
/* One renderer for both the Blender texture (design/hero/texture.html) and the anatomy section. */
/* Regions carry data-part so callouts can anchor to them. Needs qrcode-generator on window. */

(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n).toFixed(2);
  const pad = (n, w) => String(n).padStart(w, '0');

  function when(iso) {
    const [d, t] = iso.split('T');
    const [y, m, day] = d.split('-');
    return `${day}/${m}/${y} ${t.slice(0, 5)}`;
  }

  /* SVG keeps the code sharp at any size, which matters once it is a texture */
  function qrSvg(text, label) {
    if (!root.qrcode) return '';
    const qr = root.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="${label}"><path d="${d}"/></svg>`;
  }

  function row(l, r, cls = '') {
    return `<div class="rr ${cls}"><span>${l}</span><span>${r}</span></div>`;
  }

  function render(el, R) {
    const lines = R.lines.map(l => `
      <div class="rl">
        <div class="rr"><span>${esc(l.name)}</span><span>${money(l.qty * l.price)} ${esc(l.taxCode)}</span></div>
        <div class="rq">${l.qty} x ${money(l.price)}</div>
      </div>`).join('');

    const taxes = R.taxes.map(t =>
      row(`${esc(t.name)} sales`, money(t.sales)) + row(`${esc(t.name)} tax`, money(t.tax))).join('');

    const pays = R.payments.map(p => row(esc(p.moneyType), money(p.amount))).join('');

    el.innerHTML = `
      <div class="rc-paper">
        <div class="rp" data-part="seller">
          <div class="rc-name">${esc(R.seller.name)}</div>
          <div class="rc-c">TIN ${esc(R.seller.tin)}</div>
          <div class="rc-c">${esc(R.seller.address)}</div>
        </div>
        <div class="rc-title${R.placeholder ? ' is-sample' : ''}">${R.placeholder ? 'SAMPLE · ' : ''}${esc(R.title)}</div>
        <div class="rp" data-part="meta">
          ${row('Invoice No', esc(R.invoiceNo))}
          ${row('Date', when(R.receiptDate))}
          ${row('Device ID', R.device.id)}
          ${row('Device serial', esc(R.device.serial))}
          ${row('Fiscal day No', R.fiscalDayNo)}
          ${row('Receipt No', `${R.receiptCounter}/${pad(R.receiptGlobalNo, 6)}`)}
        </div>
        <div class="rc-rule"></div>
        <div class="rp" data-part="lines">${lines}</div>
        <div class="rc-rule"></div>
        <div class="rp" data-part="tax">${taxes}</div>
        <div class="rp" data-part="total">
          ${row(`TOTAL ${esc(R.currency)}`, money(R.total), 'rc-total')}
          ${pays}
          ${row('Change', money(R.change))}
        </div>
        <div class="rc-rule"></div>
        <div class="rp" data-part="verify">
          <div class="rc-c">Verification code</div>
          <div class="rc-code">${esc(R.verificationCode)}</div>
          ${R.placeholder
            ? '<div class="rc-c rc-small"><b>Sample, not issued by FDMS.</b><br>This code and QR will not verify.</div>'
            : `<div class="rc-c rc-small">You can verify this receipt manually at<br>${esc(R.qrUrl)}</div>`}
        </div>
        <div class="rp rc-qr" data-part="qr">${qrSvg(R.qrData, R.placeholder ? 'Sample QR code' : 'Verification QR code')}</div>
        <div class="rc-c rc-small rc-end">Thank you</div>
      </div>`;
    return el;
  }

  async function load(url = 'data/receipt.json') {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`receipt ${res.status}`);
    return res.json();
  }

  root.FiscalReceipt = { render, load };
})(window);
