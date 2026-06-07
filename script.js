/* =============================================
   INVOICE GENERATOR — script.js
   ============================================= */

/* ---- State ---- */
let items = [{ id: Date.now(), description: '', qty: 1, price: 0 }];
let currentEditId = null; // ID of loaded saved invoice (null = new)

const CURRENCIES = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  CAD: 'CA$',
};

/* ---- DOM Refs ---- */
const $ = (id) => document.getElementById(id);

const el = {
  invoiceNumber:   $('invoiceNumber'),
  invoiceDate:     $('invoiceDate'),
  dueDate:         $('dueDate'),
  companyName:     $('companyName'),
  companyEmail:    $('companyEmail'),
  companyAddress:  $('companyAddress'),
  clientName:      $('clientName'),
  clientEmail:     $('clientEmail'),
  clientAddress:   $('clientAddress'),
  taxRate:         $('taxRate'),
  discountRate:    $('discountRate'),
  notes:           $('notes'),
  lineItems:       $('lineItems'),
  currencySelect:  $('currencySelect'),
  themeToggle:     $('themeToggle'),
  // totals
  subtotalDisplay:  $('subtotalDisplay'),
  taxRateDisplay:   $('taxRateDisplay'),
  taxDisplay:       $('taxDisplay'),
  discountRateDisplay: $('discountRateDisplay'),
  discountDisplay:  $('discountDisplay'),
  totalDisplay:     $('totalDisplay'),
  // preview
  prevCompanyName:    $('prev-companyName'),
  prevCompanyAddress: $('prev-companyAddress'),
  prevCompanyEmail:   $('prev-companyEmail'),
  prevClientName:     $('prev-clientName'),
  prevClientAddress:  $('prev-clientAddress'),
  prevClientEmail:    $('prev-clientEmail'),
  prevInvoiceNumber:  $('prev-invoiceNumber'),
  prevInvoiceDate:    $('prev-invoiceDate'),
  prevDueDate:        $('prev-dueDate'),
  prevItems:          $('prev-items'),
  prevSubtotal:       $('prev-subtotal'),
  prevTaxRate:        $('prev-taxRate'),
  prevTax:            $('prev-tax'),
  prevDiscountRate:   $('prev-discountRate'),
  prevDiscount:       $('prev-discount'),
  prevTotal:          $('prev-total'),
  prevNotesWrap:      $('prev-notes-wrap'),
  prevNotes:          $('prev-notes'),
  taxRateDisplay2:    $('taxRateDisplay'),
  toast:              $('toast'),
  savedList:          $('savedList'),
  savedDrawer:        $('savedDrawer'),
  drawerOverlay:      $('drawerOverlay'),
};

/* =============================================
   INIT
   ============================================= */
function init() {
  // Default dates
  const today = new Date();
  el.invoiceDate.value = formatDateInput(today);
  const due = new Date(today);
  due.setDate(due.getDate() + 14);
  el.dueDate.value = formatDateInput(due);

  // Auto invoice number
  el.invoiceNumber.value = getNextInvoiceNumber(false);

  // Load saved currency + theme
  const savedCurrency = localStorage.getItem('ig_currency') || 'USD';
  el.currencySelect.value = savedCurrency;

  const savedTheme = localStorage.getItem('ig_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  // Render items
  renderLineItems();
  updateCalculations();
  updatePreview();
  renderSavedList();

  // Event listeners
  attachListeners();
}

/* =============================================
   EVENT LISTENERS
   ============================================= */
function attachListeners() {
  // Form inputs → live preview
  const liveInputs = [
    el.invoiceNumber, el.invoiceDate, el.dueDate,
    el.companyName, el.companyEmail, el.companyAddress,
    el.clientName, el.clientEmail, el.clientAddress,
    el.taxRate, el.discountRate, el.notes,
  ];
  liveInputs.forEach((inp) => {
    inp.addEventListener('input', () => {
      updateCalculations();
      updatePreview();
    });
  });

  // Buttons
  $('addItemBtn').addEventListener('click', addItem);
  $('saveBtn').addEventListener('click', saveInvoice);
  $('exportPdfBtn').addEventListener('click', exportPdf);
  $('printBtn').addEventListener('click', printInvoice);
  $('duplicateBtn').addEventListener('click', duplicateInvoice);
  $('newBtn').addEventListener('click', newInvoice);
  $('themeToggle').addEventListener('click', toggleTheme);
  $('openSavedBtn').addEventListener('click', openDrawer);
  $('closeDrawerBtn').addEventListener('click', closeDrawer);
  $('drawerOverlay').addEventListener('click', closeDrawer);

  // Currency
  el.currencySelect.addEventListener('change', () => {
    localStorage.setItem('ig_currency', el.currencySelect.value);
    updateCalculations();
    updatePreview();
  });
}

/* =============================================
   LINE ITEMS
   ============================================= */
function addItem() {
  items.push({ id: Date.now(), description: '', qty: 1, price: 0 });
  renderLineItems();
  updateCalculations();
  updatePreview();
  // Focus new description
  const inputs = el.lineItems.querySelectorAll('.item-desc');
  if (inputs.length) inputs[inputs.length - 1].focus();
}

function removeItem(id) {
  if (items.length === 1) {
    showToast('At least one item is required');
    return;
  }
  items = items.filter((item) => item.id !== id);
  renderLineItems();
  updateCalculations();
  updatePreview();
}

function renderLineItems() {
  el.lineItems.innerHTML = '';
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'line-item';
    row.dataset.id = item.id;

    const total = (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0);

    row.innerHTML = `
      <input
        class="item-desc"
        type="text"
        placeholder="Item description"
        value="${escHtml(item.description)}"
        data-testid="input-item-desc-${item.id}"
      />
      <input
        class="item-qty"
        type="number"
        min="0"
        step="1"
        value="${item.qty}"
        data-testid="input-item-qty-${item.id}"
      />
      <input
        class="item-price"
        type="number"
        min="0"
        step="0.01"
        value="${item.price}"
        data-testid="input-item-price-${item.id}"
      />
      <div class="item-total">${formatMoney(total)}</div>
      <button class="btn-delete-item" title="Remove item" data-testid="button-delete-item-${item.id}">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
      </button>
    `;

    // Item events
    row.querySelector('.item-desc').addEventListener('input', (e) => {
      item.description = e.target.value;
      updatePreview();
    });
    row.querySelector('.item-qty').addEventListener('input', (e) => {
      item.qty = e.target.value;
      updateRowTotal(row, item);
      updateCalculations();
      updatePreview();
    });
    row.querySelector('.item-price').addEventListener('input', (e) => {
      item.price = e.target.value;
      updateRowTotal(row, item);
      updateCalculations();
      updatePreview();
    });
    row.querySelector('.btn-delete-item').addEventListener('click', () => {
      removeItem(item.id);
    });

    el.lineItems.appendChild(row);
  });
}

function updateRowTotal(row, item) {
  const total = (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0);
  row.querySelector('.item-total').textContent = formatMoney(total);
}

/* =============================================
   CALCULATIONS
   ============================================= */
function updateCalculations() {
  const { subtotal, tax, discount, total, taxRate, discountRate } = calcTotals();

  el.subtotalDisplay.textContent = formatMoney(subtotal);
  el.taxRateDisplay.textContent = taxRate;
  el.taxDisplay.textContent = formatMoney(tax);
  el.discountRateDisplay.textContent = discountRate;
  el.discountDisplay.textContent = '- ' + formatMoney(discount);
  el.totalDisplay.textContent = formatMoney(total);

  // Show/hide discount row
  const discRow = document.querySelector('.discount-row');
  if (discRow) discRow.style.display = discountRate > 0 ? '' : 'none';
}

function calcTotals() {
  const subtotal = items.reduce((sum, item) => {
    return sum + (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0);
  }, 0);
  const taxRate = parseFloat(el.taxRate.value) || 0;
  const discountRate = parseFloat(el.discountRate.value) || 0;
  const tax = subtotal * (taxRate / 100);
  const discount = subtotal * (discountRate / 100);
  const total = subtotal + tax - discount;
  return { subtotal, tax, discount, total, taxRate, discountRate };
}

/* =============================================
   LIVE PREVIEW UPDATE
   ============================================= */
function updatePreview() {
  const { subtotal, tax, discount, total, taxRate, discountRate } = calcTotals();

  // Company
  el.prevCompanyName.textContent = el.companyName.value || '';
  el.prevCompanyAddress.textContent = el.companyAddress.value || '';
  el.prevCompanyEmail.textContent = el.companyEmail.value || '';

  // Client
  el.prevClientName.textContent = el.clientName.value || '';
  el.prevClientAddress.textContent = el.clientAddress.value || '';
  el.prevClientEmail.textContent = el.clientEmail.value || '';

  // Meta
  el.prevInvoiceNumber.textContent = el.invoiceNumber.value || '-';
  el.prevInvoiceDate.textContent = formatDateDisplay(el.invoiceDate.value);
  el.prevDueDate.textContent = formatDateDisplay(el.dueDate.value);

  // Totals
  el.prevSubtotal.textContent = formatMoney(subtotal);
  el.prevTaxRate.textContent = taxRate;
  el.prevTax.textContent = formatMoney(tax);
  el.prevDiscountRate.textContent = discountRate;
  el.prevDiscount.textContent = '- ' + formatMoney(discount);
  el.prevTotal.textContent = formatMoney(total);

  // Show/hide discount row in preview
  const prevDiscRow = document.querySelector('.inv-discount-row');
  if (prevDiscRow) prevDiscRow.style.display = discountRate > 0 ? '' : 'none';

  // Items table
  el.prevItems.innerHTML = '';
  if (items.length === 0 || items.every((i) => !i.description && !i.price)) {
    const emptyRow = document.createElement('tr');
    emptyRow.className = 'inv-empty-row';
    emptyRow.innerHTML = '<td colspan="4">No items added yet</td>';
    el.prevItems.appendChild(emptyRow);
  } else {
    items.forEach((item) => {
      if (!item.description && !parseFloat(item.price)) return;
      const row = document.createElement('tr');
      const itemTotal = (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0);
      row.innerHTML = `
        <td>${escHtml(item.description) || '-'}</td>
        <td>${item.qty || 0}</td>
        <td>${formatMoney(parseFloat(item.price) || 0)}</td>
        <td>${formatMoney(itemTotal)}</td>
      `;
      el.prevItems.appendChild(row);
    });
  }

  // Notes
  const notesVal = el.notes.value.trim();
  if (notesVal) {
    el.prevNotesWrap.classList.add('visible');
    el.prevNotes.textContent = notesVal;
  } else {
    el.prevNotesWrap.classList.remove('visible');
  }
}

/* =============================================
   SAVE & LOAD
   ============================================= */
function saveInvoice() {
  if (!el.clientName.value.trim()) {
    showToast('Client name is required');
    el.clientName.focus();
    return;
  }

  const invoice = collectInvoiceData();
  const saved = getSaved();

  if (currentEditId) {
    // Update existing
    const idx = saved.findIndex((s) => s.id === currentEditId);
    if (idx !== -1) {
      saved[idx] = { ...invoice, id: currentEditId };
    } else {
      saved.unshift({ ...invoice, id: currentEditId });
    }
  } else {
    // New save — bump counter
    invoice.id = 'inv_' + Date.now();
    bumpInvoiceCounter();
    saved.unshift(invoice);
    currentEditId = invoice.id;
  }

  localStorage.setItem('ig_invoices', JSON.stringify(saved));
  renderSavedList();
  showToast('Invoice saved');

  // Brief success feedback
  const btn = $('saveBtn');
  btn.classList.add('success');
  setTimeout(() => btn.classList.remove('success'), 1400);
}

function getSaved() {
  try {
    return JSON.parse(localStorage.getItem('ig_invoices') || '[]');
  } catch {
    return [];
  }
}

function collectInvoiceData() {
  return {
    id: null,
    invoiceNumber: el.invoiceNumber.value,
    invoiceDate: el.invoiceDate.value,
    dueDate: el.dueDate.value,
    companyName: el.companyName.value,
    companyEmail: el.companyEmail.value,
    companyAddress: el.companyAddress.value,
    clientName: el.clientName.value,
    clientEmail: el.clientEmail.value,
    clientAddress: el.clientAddress.value,
    taxRate: el.taxRate.value,
    discountRate: el.discountRate.value,
    notes: el.notes.value,
    currency: el.currencySelect.value,
    items: JSON.parse(JSON.stringify(items)),
    savedAt: new Date().toISOString(),
  };
}

function loadInvoice(invoice) {
  el.invoiceNumber.value = invoice.invoiceNumber || '';
  el.invoiceDate.value = invoice.invoiceDate || '';
  el.dueDate.value = invoice.dueDate || '';
  el.companyName.value = invoice.companyName || '';
  el.companyEmail.value = invoice.companyEmail || '';
  el.companyAddress.value = invoice.companyAddress || '';
  el.clientName.value = invoice.clientName || '';
  el.clientEmail.value = invoice.clientEmail || '';
  el.clientAddress.value = invoice.clientAddress || '';
  el.taxRate.value = invoice.taxRate || 10;
  el.discountRate.value = invoice.discountRate || 0;
  el.notes.value = invoice.notes || '';

  if (invoice.currency) {
    el.currencySelect.value = invoice.currency;
    localStorage.setItem('ig_currency', invoice.currency);
  }

  items = invoice.items && invoice.items.length
    ? invoice.items
    : [{ id: Date.now(), description: '', qty: 1, price: 0 }];

  currentEditId = invoice.id;
  renderLineItems();
  updateCalculations();
  updatePreview();
  closeDrawer();
  showToast('Invoice loaded');

  // Scroll form to top
  document.querySelector('.form-panel').scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteInvoice(id) {
  if (!confirm('Delete this invoice?')) return;
  const saved = getSaved().filter((s) => s.id !== id);
  localStorage.setItem('ig_invoices', JSON.stringify(saved));
  if (currentEditId === id) currentEditId = null;
  renderSavedList();
  showToast('Invoice deleted');
}

function renderSavedList() {
  const saved = getSaved();
  if (!saved.length) {
    el.savedList.innerHTML = '<div class="empty-state">No saved invoices yet.</div>';
    return;
  }

  el.savedList.innerHTML = '';
  saved.forEach((inv) => {
    const { subtotal, tax, discount, total } = calcTotalsFromInvoice(inv);
    const sym = CURRENCIES[inv.currency] || '$';
    const card = document.createElement('div');
    card.className = 'saved-card';
    card.dataset.id = inv.id;
    card.innerHTML = `
      <div class="saved-card-info">
        <div class="saved-card-num">${escHtml(inv.invoiceNumber || '-')}</div>
        <div class="saved-card-client">${escHtml(inv.clientName || 'No client')}</div>
        <div class="saved-card-date">${inv.savedAt ? new Date(inv.savedAt).toLocaleDateString() : ''}</div>
      </div>
      <div>
        <div class="saved-card-total">${sym}${total.toFixed(2)}</div>
        <div class="saved-card-actions">
          <button class="btn-load" data-testid="button-load-${inv.id}">Load</button>
          <button class="btn-delete" data-testid="button-delete-${inv.id}">Delete</button>
        </div>
      </div>
    `;
    card.querySelector('.btn-load').addEventListener('click', () => loadInvoice(inv));
    card.querySelector('.btn-delete').addEventListener('click', () => deleteInvoice(inv.id));
    el.savedList.appendChild(card);
  });
}

function calcTotalsFromInvoice(inv) {
  const subtotal = (inv.items || []).reduce((sum, item) => {
    return sum + (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0);
  }, 0);
  const taxRate = parseFloat(inv.taxRate) || 0;
  const discountRate = parseFloat(inv.discountRate) || 0;
  const tax = subtotal * (taxRate / 100);
  const discount = subtotal * (discountRate / 100);
  const total = subtotal + tax - discount;
  return { subtotal, tax, discount, total };
}

/* =============================================
   INVOICE NUMBER AUTO-INCREMENT
   ============================================= */
function getNextInvoiceNumber(bump = true) {
  let counter = parseInt(localStorage.getItem('ig_counter') || '1', 10);
  if (isNaN(counter) || counter < 1) counter = 1;
  if (bump) {
    localStorage.setItem('ig_counter', String(counter + 1));
  }
  return 'INV-' + String(counter).padStart(3, '0');
}

function bumpInvoiceCounter() {
  let counter = parseInt(localStorage.getItem('ig_counter') || '1', 10);
  if (isNaN(counter) || counter < 1) counter = 1;
  localStorage.setItem('ig_counter', String(counter + 1));
}

/* =============================================
   NEW / DUPLICATE
   ============================================= */
function newInvoice() {
  if (!confirm('Start a new invoice? Unsaved changes will be lost.')) return;
  currentEditId = null;
  el.invoiceNumber.value = getNextInvoiceNumber(false);

  const today = new Date();
  el.invoiceDate.value = formatDateInput(today);
  const due = new Date(today);
  due.setDate(due.getDate() + 14);
  el.dueDate.value = formatDateInput(due);

  el.companyName.value = '';
  el.companyEmail.value = '';
  el.companyAddress.value = '';
  el.clientName.value = '';
  el.clientEmail.value = '';
  el.clientAddress.value = '';
  el.taxRate.value = 10;
  el.discountRate.value = 0;
  el.notes.value = '';

  items = [{ id: Date.now(), description: '', qty: 1, price: 0 }];
  renderLineItems();
  updateCalculations();
  updatePreview();
  showToast('New invoice created');
}

function duplicateInvoice() {
  currentEditId = null;
  const nextNum = getNextInvoiceNumber(false);
  el.invoiceNumber.value = nextNum;

  items = items.map((item) => ({ ...item, id: Date.now() + Math.random() }));
  renderLineItems();
  updateCalculations();
  updatePreview();
  showToast('Invoice duplicated as ' + nextNum);
}

/* =============================================
   PDF EXPORT
   ============================================= */
function exportPdf() {
  const element = document.getElementById('invoice-preview');
  const btn = document.getElementById('exportPdfBtn');

  const invoiceNum = el.invoiceNumber.value || 'invoice';
  const filename = invoiceNum.replace(/[^a-zA-Z0-9-_]/g, '_') + '.pdf';

  btn.disabled = true;
  btn.innerHTML = 'Generating...';

  // 🔥 مهم جدًا: تأخير بسيط + انتظار الخطوط
  setTimeout(() => {
    document.fonts.ready.then(() => {

      const opt = {
        margin: 0,
        filename,
        image: {
          type: 'jpeg',
          quality: 1
        },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          scrollY: 0,
          windowWidth: element.scrollWidth,
          windowHeight: element.scrollHeight
        },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait'
        }
      };

      html2pdf()
        .set(opt)
        .from(element)
        .save()
        .then(() => {
          btn.disabled = false;
          btn.innerHTML = 'Export PDF';
        })
        .catch((err) => {
          console.log(err);
          btn.disabled = false;
          btn.innerHTML = 'Export PDF';
          alert('PDF export failed');
        });

    });
  }, 300); // 🔥 هذا يحل 70% من مشاكل الـ white PDF
}
/* =============================================
   PRINT
   ============================================= */
function printInvoice() {
  const element = $('invoice-preview');
  if (!element) return;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <title>Invoice ${el.invoiceNumber.value}</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', sans-serif; background: white; color: #1a1a2e; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        ${getPrintStyles()}
      </style>
    </head>
    <body>${element.outerHTML}</body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => { printWindow.print(); printWindow.close(); }, 600);
}

function getPrintStyles() {
  return `
    .invoice-preview { padding: 40px 44px; }
    .inv-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 32px; margin-bottom: 32px; }
    .inv-company-name { font-size: 1.4rem; font-weight: 700; color: #4f46e5; margin-bottom: 6px; }
    .inv-company-details { display: flex; flex-direction: column; gap: 2px; font-size: 0.82rem; color: #6b7280; }
    .inv-meta { text-align: right; }
    .inv-meta-title { font-size: 1.5rem; font-weight: 800; color: #4f46e5; letter-spacing: 0.08em; margin-bottom: 10px; }
    .inv-meta-row { display: flex; gap: 16px; justify-content: flex-end; font-size: 0.82rem; margin-bottom: 3px; }
    .inv-meta-row span:first-child { color: #9ca3af; }
    .inv-meta-row span:last-child { font-weight: 600; color: #111827; min-width: 90px; text-align: right; }
    .inv-divider { height: 2px; background: #4f46e5; margin-bottom: 24px; }
    .inv-bill-to { margin-bottom: 28px; }
    .inv-bill-label { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.1em; color: #9ca3af; margin-bottom: 6px; }
    .inv-client-name { font-size: 1.05rem; font-weight: 700; color: #111827; margin-bottom: 4px; }
    .inv-client-details { display: flex; flex-direction: column; gap: 2px; font-size: 0.82rem; color: #6b7280; }
    .inv-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    .inv-table thead tr { background: #f5f3ff; }
    .inv-table th { padding: 10px 12px; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: #7c3aed; text-align: left; border-bottom: 2px solid #ede9fe; }
    .th-qty, .th-price, .th-total { text-align: right; }
    .inv-table tbody tr { border-bottom: 1px solid #f3f4f6; }
    .inv-table td { padding: 10px 12px; font-size: 0.85rem; color: #374151; }
    .inv-table td:nth-child(2), .inv-table td:nth-child(3), .inv-table td:nth-child(4) { text-align: right; }
    .inv-table td:last-child { font-weight: 600; color: #111827; }
    .inv-totals { display: flex; flex-direction: column; gap: 6px; margin-left: auto; width: 260px; padding: 16px; background: #f9fafb; border-radius: 8px; margin-bottom: 24px; }
    .inv-totals-row { display: flex; justify-content: space-between; font-size: 0.85rem; color: #6b7280; }
    .inv-totals-row span:last-child { font-weight: 500; color: #111827; }
    .inv-discount-row span { color: #059669 !important; }
    .inv-total-row { border-top: 2px solid #e5e7eb; padding-top: 10px; margin-top: 4px; font-size: 1.05rem !important; font-weight: 700 !important; }
    .inv-total-row span:first-child { color: #111827 !important; }
    .inv-total-row span:last-child { color: #4f46e5 !important; font-weight: 800 !important; }
    .inv-notes { margin-bottom: 24px; }
    .inv-notes-label { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.1em; color: #9ca3af; margin-bottom: 6px; }
    .inv-notes p { font-size: 0.82rem; color: #6b7280; line-height: 1.6; white-space: pre-wrap; }
    .inv-footer { text-align: center; font-size: 0.78rem; color: #c4b5fd; border-top: 1px solid #ede9fe; padding-top: 16px; font-style: italic; }
  `;
}

/* =============================================
   DRAWER
   ============================================= */
function openDrawer() {
  renderSavedList();
  el.savedDrawer.classList.add('open');
  el.drawerOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  el.savedDrawer.classList.remove('open');
  el.drawerOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

/* =============================================
   THEME
   ============================================= */
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('ig_theme', next);
}

/* =============================================
   TOAST
   ============================================= */
function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add('show');
  clearTimeout(el.toast._timer);
  el.toast._timer = setTimeout(() => el.toast.classList.remove('show'), 2400);
}

/* =============================================
   HELPERS
   ============================================= */
function formatMoney(amount) {
  const currency = el.currencySelect ? el.currencySelect.value : 'USD';
  const sym = CURRENCIES[currency] || '$';
  return sym + parseFloat(amount || 0).toFixed(2);
}

function formatDateInput(date) {
  const d = new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---- Start ---- */
document.addEventListener('DOMContentLoaded', init);
