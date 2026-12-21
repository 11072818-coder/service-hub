import { getServiceById, getMasterById, getPostById } from './constants';

export function openCombinedReceiptPDF(bookingsInput) {
  const list = Array.isArray(bookingsInput) ? bookingsInput : [bookingsInput];
  if (list.length === 0) return;

  // Сортуємо роботи у хронологічному порядку візиту
  const sorted = [...list].sort(
    (a, b) => new Date(a.start_time || 0) - new Date(b.start_time || 0)
  );

  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const createdDate = new Date().toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const visitDate = first.start_time
    ? new Date(first.start_time).toLocaleDateString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'За графіком';

  const startTimeStr = first.start_time
    ? new Date(first.start_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : '';
  const endTimeStr = last.end_time
    ? new Date(last.end_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : '';
  const timeRangeDisplay = startTimeStr && endTimeStr ? `${visitDate} (${startTimeStr} – ${endTimeStr})` : visitDate;

  const clientName = first.client?.full_name || 'Клієнт СТО';
  const clientPhone = first.client?.phone || 'Не вказано';
  const carTitle = first.car ? `${first.car.brand} ${first.car.model}` : 'Автомобіль клієнта';
  const carPlate = first.car?.plate_number || '—';
  const carYear = first.car?.year || '—';
  const carVin = first.car?.vin || 'Не вказано';

  // Збираємо унікальних майстрів та пости, задіяних у візиті
  const uniqueMasters = [
    ...new Set(sorted.map((b) => getMasterById(b.master_id).name)),
  ].join(', ');
  const uniquePosts = [
    ...new Set(sorted.map((b) => getPostById(b.post_id).name.split(' (')[0])),
  ].join(', ');

  let baseSum = 0;
  let extraSum = 0;
  let discountSum = 0;
  const promoLabels = [];
  const rows = [];
  let rowIndex = 1;

  sorted.forEach((b) => {
    const service = getServiceById(b.service_id);
    const master = getMasterById(b.master_id);
    const itemBase = Number(b.price || service.price || 0);
    baseSum += itemBase;

    if (Number(b.discount_amount || 0) > 0) {
      discountSum += Number(b.discount_amount);
      if (b.promo_code) promoLabels.push(b.promo_code);
    }

    rows.push(`
      <tr>
        <td style="text-align:center;">${rowIndex++}</td>
        <td>
          <strong>${service.name}</strong>
          <div style="color:#64748b; font-size:11.5px; margin-top:2px;">
            Основна послуга • Виконавець: ${master.name}
          </div>
        </td>
        <td style="text-align:center;">1</td>
        <td style="text-align:right;">${itemBase.toFixed(2)} грн</td>
        <td style="text-align:right; font-weight:600;">${itemBase.toFixed(2)} грн</td>
      </tr>
    `);

    const extraItems = b.extra_items || [];
    extraItems.forEach((extra) => {
      const ePrice = Number(extra.price || 0);
      extraSum += ePrice;
      rows.push(`
        <tr>
          <td style="text-align:center;">${rowIndex++}</td>
          <td>
            ${extra.title}
            <div style="color:#64748b; font-size:11.5px; margin-top:2px;">
              Додатково виявлена несправність / запчастина (${master.name})
            </div>
          </td>
          <td style="text-align:center;">1</td>
          <td style="text-align:right;">${ePrice.toFixed(2)} грн</td>
          <td style="text-align:right; font-weight:600;">${ePrice.toFixed(2)} грн</td>
        </tr>
      `);
    });
  });

  const totalSum = Math.max(0, baseSum + extraSum - discountSum);

  // Збираємо всі скарги клієнта та висновки майстрів без дублювання
  const clientComments = [...new Set(sorted.map((b) => b.client_comment).filter(Boolean))];
  const masterNotes = [
    ...new Set(
      sorted
        .filter((b) => b.master_note)
        .map((b) => `${getServiceById(b.service_id).name}: ${b.master_note}`)
    ),
  ];

  const docNumber = sorted.length > 1 ? `${first.id}–${last.id}` : `${first.id}`;

  const discountRowHtml =
    discountSum > 0
      ? `
      <div class="totals-row" style="color:#059669; font-weight:600;">
        <span>Знижка ${promoLabels.length > 0 ? `(${[...new Set(promoLabels)].join(', ')})` : '(програма лояльності)'}:</span>
        <span>-${discountSum.toFixed(2)} грн</span>
      </div>
    `
      : '';

  const htmlContent = `
<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <title>Зведений Акт виконаних робіт / Чек №${docNumber} — Service Hub</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      padding: 24px;
    }
    .toolbar {
      max-width: 840px;
      margin: 0 auto 16px auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 12px 18px;
      border-radius: 10px;
    }
    .toolbar-text { font-size: 13px; color: #1e40af; font-weight: 500; }
    .print-btn {
      background: #2563eb;
      color: #fff;
      border: none;
      padding: 9px 18px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
    }
    .print-btn:hover { background: #1d4ed8; }
    .sheet {
      max-width: 840px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 12px;
      padding: 36px 40px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.08);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 18px;
      border-bottom: 2px solid #0f172a;
    }
    .company-name { font-size: 22px; font-weight: 800; letter-spacing: 0.5px; color: #0f172a; }
    .company-sub { font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.5; }
    .doc-meta { text-align: right; }
    .doc-title { font-size: 18px; font-weight: 800; color: #0f172a; }
    .doc-date { font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.5; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 20px; }
    .info-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 16px; }
    .info-box-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      padding-bottom: 8px;
      margin-bottom: 8px;
      border-bottom: 1px solid #e2e8f0;
    }
    .info-row { font-size: 13px; margin-bottom: 5px; color: #1e293b; line-height: 1.4; }
    .info-row:last-child { margin-bottom: 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 22px; font-size: 13px; }
    thead th { background: #0f172a; color: #ffffff; padding: 10px 12px; text-align: left; font-weight: 600; }
    tbody td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .totals-wrapper { display: flex; justify-content: flex-end; margin-top: 18px; }
    .totals-table { width: 360px; }
    .totals-row { display: flex; justify-content: space-between; font-size: 13px; padding: 5px 0; color: #334155; }
    .totals-final {
      display: flex;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      padding-top: 10px;
      margin-top: 6px;
      border-top: 2px solid #0f172a;
    }
    .notes-box {
      margin-top: 20px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 16px;
      font-size: 13px;
      line-height: 1.6;
    }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 32px; padding-top: 16px; }
    .sign-block { font-size: 12px; color: #334155; }
    .sign-line { border-bottom: 1px solid #475569; height: 26px; margin-bottom: 6px; }
    .warranty-note {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px dashed #cbd5e1;
      font-size: 11px;
      color: #64748b;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 12px 16px; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="toolbar-text">📄 Зведений Акт виконаних робіт та рахунок на оплату (${rows.length} поз.)</span>
    <button class="print-btn" onclick="window.print()">Друкувати / Зберегти PDF</button>
  </div>

  <div class="sheet">
    <div class="header">
      <div>
        <div class="company-name">⚙️ SERVICE HUB AUTO</div>
        <div class="company-sub">
          Авторизований технічний центр обслуговування автомобілів<br />
          Адреса: м. Київ, вул. Промислова, 14 | Тел.: +380 (67) 555-01-99<br />
          ЄДРПОУ: 41289450 | Платник єдиного податку 3 групи
        </div>
      </div>
      <div class="doc-meta">
        <div class="doc-title">АКТ ВИКОНАНИХ РОБІТ / ЧЕК № ${docNumber}</div>
        <div class="doc-date">
          Дата формування: ${createdDate}<br />
          Час обслуговування: ${timeRangeDisplay}
        </div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-box">
        <div class="info-box-title">ЗАМОВНИК ТА ВИКОНАВЦІ</div>
        <div class="info-row"><strong>Замовник (Клієнт):</strong> ${clientName}</div>
        <div class="info-row"><strong>Телефон:</strong> ${clientPhone}</div>
        <div class="info-row"><strong>Виконавці:</strong> ${uniqueMasters}</div>
        <div class="info-row"><strong>Задіяні пости:</strong> ${uniquePosts}</div>
      </div>

      <div class="info-box">
        <div class="info-box-title">ТРАНСПОРТНИЙ ЗАСІБ</div>
        <div class="info-row"><strong>Марка та модель:</strong> ${carTitle}</div>
        <div class="info-row"><strong>Державний номер:</strong> ${carPlate}</div>
        <div class="info-row"><strong>Рік випуску:</strong> ${carYear}</div>
        <div class="info-row"><strong>VIN-код:</strong> ${carVin}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:45px; text-align:center;">№</th>
          <th>Найменування виконаних робіт та встановлених запчастин</th>
          <th style="width:65px; text-align:center;">К-сть</th>
          <th style="width:120px; text-align:right;">Ціна</th>
          <th style="width:130px; text-align:right;">Сума</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>

    <div class="totals-wrapper">
      <div class="totals-table">
        <div class="totals-row">
          <span>Основні роботи (${sorted.length} поз.):</span>
          <span>${baseSum.toFixed(2)} грн</span>
        </div>
        <div class="totals-row">
          <span>Додаткові роботи / запчастини:</span>
          <span>${extraSum.toFixed(2)} грн</span>
        </div>
        ${discountRowHtml}
        <div class="totals-row">
          <span>ПДВ (без ПДВ):</span>
          <span>0.00 грн</span>
        </div>
        <div class="totals-final">
          <span>РАЗОМ ДО СПЛАТИ:</span>
          <span>${totalSum.toFixed(2)} грн</span>
        </div>
      </div>
    </div>

    <div class="notes-box">
      <div><strong>Заявлена несправність клієнта:</strong> ${clientComments.length > 0 ? clientComments.join('; ') : 'Не вказано'}</div>
      <div><strong>Технічний висновок та рекомендації майстрів:</strong> ${masterNotes.length > 0 ? masterNotes.join(' | ') : 'Роботи виконано в повному обсязі згідно з регламентом виробника.'}</div>
    </div>

    <div class="signatures">
      <div class="sign-block">
        <div class="sign-line"></div>
        <div><strong>Від імені виконавця (СТО):</strong> ___________________ / Service Hub /</div>
      </div>
      <div class="sign-block">
        <div class="sign-line"></div>
        <div><strong>Замовник (Клієнт):</strong> ___________________ / ${clientName} /</div>
      </div>
    </div>

    <div class="warranty-note">
      Гарантія на виконані роботи становить 6 місяців або 10 000 км пробігу. Роботи виконані в повному обсязі, замовник претензій щодо обсягу, якості та вартості не має. Документ є єдиним зведеним рахунком для розрахунку на касі СТО.
    </div>
  </div>
</body>
</html>
  `;

  const printWindow = window.open('', '_blank', 'width=940,height=840');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
}

export const openReceiptPDF = openCombinedReceiptPDF;
export const openInvoicePDF = openCombinedReceiptPDF;