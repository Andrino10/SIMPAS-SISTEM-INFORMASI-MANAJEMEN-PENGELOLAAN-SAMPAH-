(() => {
  const {
    initLayout,
    apiFetch,
    showToast,
    escapeHtml,
    getTodayDateString,
    formatWeight,
    formatWeightFixed,
    formatDateIndo,
    getCategoryBadgeClass,
    getCategoryColor,
    refreshIcons,
    LONG_MONTHS
  } = window.SIMPAS;

  initLayout({
    activePage: 'reports',
    title: 'Laporan',
    subtitle: 'Rekapitulasi mingguan, bulanan, tahunan, serta export PDF & Excel'
  });

  let activeType = 'weekly';
  let currentReport = null;
  let currentSettings = {};
  let reportChartInstance = null;

  const tabs = document.querySelectorAll('.report-tab');
  const filterForm = document.getElementById('report-filter-form');
  const weeklyDateInput = document.getElementById('weekly-date');
  const monthlyMonthSelect = document.getElementById('monthly-month');
  const monthlyYearInput = document.getElementById('monthly-year');
  const yearlyYearInput = document.getElementById('yearly-year');
  const customStartInput = document.getElementById('custom-start');
  const customEndInput = document.getElementById('custom-end');

  const btnExportPdf = document.getElementById('btn-export-pdf');
  const btnExportExcel = document.getElementById('btn-export-excel');
  const btnPrint = document.getElementById('btn-print');

  function initFilterDefaults() {
    const today = getTodayDateString();
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    weeklyDateInput.value = today;

    monthlyMonthSelect.innerHTML = LONG_MONTHS.map(
      (name, idx) => `<option value="${idx + 1}" ${idx + 1 === currentMonth ? 'selected' : ''}>${escapeHtml(name)}</option>`
    ).join('');
    monthlyYearInput.value = currentYear;
    yearlyYearInput.value = currentYear;

    const firstOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
    customStartInput.value = firstOfMonth;
    customEndInput.value = today;
  }

  function switchTab(type) {
    activeType = type;
    tabs.forEach((tab) => {
      const isMatch = tab.dataset.type === type;
      tab.classList.toggle('active', isMatch);
      tab.setAttribute('aria-selected', String(isMatch));
    });

    document.querySelectorAll('[data-filter-group]').forEach((el) => {
      el.classList.toggle('hidden', el.dataset.filterGroup !== type);
    });
  }

  function buildQueryParams() {
    const params = new URLSearchParams({ type: activeType });
    if (activeType === 'weekly') {
      if (weeklyDateInput.value) params.set('date', weeklyDateInput.value);
    } else if (activeType === 'monthly') {
      params.set('month', monthlyMonthSelect.value);
      params.set('year', monthlyYearInput.value);
    } else if (activeType === 'yearly') {
      params.set('year', yearlyYearInput.value);
    } else if (activeType === 'custom') {
      params.set('start_date', customStartInput.value);
      params.set('end_date', customEndInput.value);
    }
    return params;
  }

  function setActionButtonsEnabled(enabled) {
    btnExportPdf.disabled = !enabled;
    btnExportExcel.disabled = !enabled;
    btnPrint.disabled = !enabled;
  }

  async function loadReport() {
    if (activeType === 'custom') {
      if (!customStartInput.value || !customEndInput.value) {
        showToast('Tanggal mulai dan tanggal selesai wajib diisi.', 'warning');
        return;
      }
      if (customStartInput.value > customEndInput.value) {
        showToast('Tanggal mulai tidak boleh lebih besar dari tanggal selesai.', 'warning');
        return;
      }
    }

    try {
      setActionButtonsEnabled(false);
      const params = buildQueryParams();
      const { data, settings } = await apiFetch(`/api/reports?${params.toString()}`);
      currentReport = data;
      currentSettings = settings || {};
      renderReport(currentReport, currentSettings);
      setActionButtonsEnabled(true);
    } catch (err) {
      showToast(err.message || 'Gagal memuat laporan.', 'error');
    }
  }

  function renderComparison(comparison) {
    const wrap = document.getElementById('report-comparison-wrap');
    if (!comparison) {
      wrap.innerHTML = '';
      return;
    }

    let pillClass = 'trend-same';
    let icon = 'minus';
    let sign = '';
    if (comparison.trend === 'up') {
      pillClass = 'trend-up';
      icon = 'trending-up';
      sign = '+';
    } else if (comparison.trend === 'down') {
      pillClass = 'trend-down';
      icon = 'trending-down';
    }

    wrap.innerHTML = `
      <span class="trend-pill ${pillClass}" title="Dibandingkan dengan ${escapeHtml(comparison.label)} (${escapeHtml(formatWeight(comparison.previous_total))})">
        <i data-lucide="${icon}" style="width:14px;height:14px;"></i>
        <span>${sign}${escapeHtml(formatWeight(comparison.difference))} (${sign}${comparison.percentage_change}%) vs ${escapeHtml(comparison.label)}</span>
      </span>
    `;
  }

  function renderCategoryCards(categorySummary) {
    const container = document.getElementById('report-category-cards');
    if (!categorySummary || categorySummary.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = categorySummary
      .map((cat, idx) => {
        const color = getCategoryColor(cat.category_name, idx);
        return `
          <div class="stat-card" style="border-top:3px solid ${color};">
            <div>
              <div class="stat-label">${escapeHtml(cat.category_name)}</div>
              <div class="stat-value" style="font-size:22px;">${escapeHtml(formatWeight(cat.total_weight))}</div>
              <div class="stat-meta">${cat.percentage}% • ${cat.record_count} data</div>
            </div>
            <div class="stat-icon" style="background:${color}18;color:${color};">
              <i data-lucide="package"></i>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderChart(report) {
    const chartTitle = document.getElementById('report-chart-title');
    const chartSubtitle = document.getElementById('report-chart-subtitle');
    if (report.chart.type === 'monthly') {
      chartTitle.textContent = 'Grafik Jumlah Sampah Bulanan';
      chartSubtitle.textContent = `Total berat sampah per bulan sepanjang ${report.period_label} (kg)`;
    } else {
      chartTitle.textContent = 'Grafik Jumlah Sampah Harian';
      chartSubtitle.textContent = `Total berat sampah per hari pada periode ${report.period_label} (kg)`;
    }

    const ctx = document.getElementById('reportChart').getContext('2d');
    if (reportChartInstance) reportChartInstance.destroy();

    reportChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: report.chart.labels,
        datasets: [
          {
            label: 'Total Berat (kg)',
            data: report.chart.values,
            backgroundColor: 'rgba(21, 128, 61, 0.78)',
            hoverBackgroundColor: '#166534',
            borderRadius: 6,
            maxBarThickness: 42
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => ` ${formatWeight(context.parsed.y)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (v) => `${v} kg`
            },
            grid: { color: '#f1f5f9' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }

  function renderCategoryTable(report) {
    const container = document.getElementById('report-category-table');
    const rows = report.category_summary || [];
    if (rows.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>Tidak ada kategori tersedia.</p></div>`;
      return;
    }

    const bodyHtml = rows
      .map(
        (cat, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><span class="badge ${getCategoryBadgeClass(cat.category_name)}">${escapeHtml(cat.category_name)}</span></td>
          <td class="text-right" style="font-weight:700;">${escapeHtml(formatWeight(cat.total_weight))}</td>
          <td class="text-center">${cat.record_count}</td>
          <td class="text-right">${cat.percentage}%</td>
        </tr>
      `
      )
      .join('');

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Kategori</th>
            <th class="text-right">Total Berat</th>
            <th class="text-center">Jumlah Data</th>
            <th class="text-right">Persentase</th>
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="2">TOTAL</td>
            <td class="text-right">${escapeHtml(formatWeight(report.total_weight))}</td>
            <td class="text-center">${report.total_records}</td>
            <td class="text-right">${report.total_weight > 0 ? '100%' : '0%'}</td>
          </tr>
        </tfoot>
      </table>
    `;
  }

  function renderTypeTable(report) {
    const container = document.getElementById('report-type-table');
    const rows = report.type_summary || [];
    if (rows.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="inbox"></i>
          <h4>Belum ada data pada periode ini</h4>
          <p>Silakan pilih periode lain atau tambahkan data pencatatan baru.</p>
        </div>
      `;
      return;
    }

    const bodyHtml = rows
      .map(
        (item, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="font-weight:600;">${escapeHtml(item.type_name)}</td>
          <td><span class="badge ${getCategoryBadgeClass(item.category_name)}">${escapeHtml(item.category_name)}</span></td>
          <td class="text-right" style="font-weight:700;">${escapeHtml(formatWeight(item.total_weight))}</td>
          <td class="text-right">${item.percentage}%</td>
        </tr>
      `
      )
      .join('');

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Jenis Sampah</th>
            <th>Kategori</th>
            <th class="text-right">Total Berat</th>
            <th class="text-right">Persentase</th>
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    `;
  }

  function renderRecordsTable(report) {
    const container = document.getElementById('report-records-table');
    const rows = report.records || [];
    if (rows.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="file-x-2"></i>
          <h4>Tidak ada pencatatan sampah pada periode ini</h4>
          <p>Laporan dihasilkan langsung dari data aktual yang tersimpan di database.</p>
        </div>
      `;
      return;
    }

    const bodyHtml = rows
      .map(
        (rec, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="white-space:nowrap;">${escapeHtml(formatDateIndo(rec.record_date))}</td>
          <td>${escapeHtml(rec.officer_name)}</td>
          <td>${escapeHtml(rec.waste_source)}</td>
          <td><span class="badge ${getCategoryBadgeClass(rec.category_name)}">${escapeHtml(rec.category_name)}</span></td>
          <td>${escapeHtml(rec.type_name)}</td>
          <td class="text-right" style="font-weight:700;white-space:nowrap;">${escapeHtml(formatWeight(rec.weight_kg))}</td>
          <td>${escapeHtml(rec.notes || '-')}</td>
        </tr>
      `
      )
      .join('');

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Tanggal</th>
            <th>Nama Petugas</th>
            <th>Lokasi / Sumber</th>
            <th>Kategori</th>
            <th>Jenis Sampah</th>
            <th class="text-right">Berat (kg)</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="6">TOTAL BERAT PERIODE INI</td>
            <td class="text-right">${escapeHtml(formatWeight(report.total_weight))}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    `;
  }

  function renderReport(report, settings) {
    document.getElementById('report-title-display').textContent = report.title;
    document.getElementById('report-period-display').textContent =
      `Periode: ${report.period_label} (${report.start_date} s.d. ${report.end_date})`;
    document.getElementById('report-total-records').textContent = report.total_records.toLocaleString('id-ID');
    document.getElementById('report-total-weight').textContent = formatWeight(report.total_weight);

    // Print header
    document.getElementById('print-org-name').textContent = settings.organization_name || 'Unit Pengelola Sampah SIMPAS';
    document.getElementById('print-org-address').textContent = settings.organization_address || '';
    document.getElementById('print-report-title').textContent = report.title;
    document.getElementById('print-report-period').textContent =
      `Periode: ${report.period_label} (${report.start_date} s.d. ${report.end_date})`;

    renderComparison(report.comparison);
    renderCategoryCards(report.category_summary);
    renderChart(report);
    renderCategoryTable(report);
    renderTypeTable(report);
    renderRecordsTable(report);
    refreshIcons();
  }

  function exportExcel() {
    if (!currentReport) return;
    const params = buildQueryParams();
    window.location.href = `/api/reports/export/excel?${params.toString()}`;
    showToast('Mengunduh file laporan Excel (.xlsx)...', 'success');
  }

  function exportPdf() {
    if (!currentReport) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('Library PDF belum siap. Silakan muat ulang halaman.', 'error');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const orgName = currentSettings.organization_name || 'Unit Pengelola Sampah SIMPAS';
    const orgAddress = currentSettings.organization_address || '';
    const managerName = currentSettings.manager_name || 'Penanggung Jawab Pengelolaan';

    // Header
    doc.setFontSize(14);
    doc.setTextColor(20, 83, 45);
    doc.setFont(undefined, 'bold');
    doc.text(currentReport.title.toUpperCase(), pageWidth / 2, 16, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.setFont(undefined, 'normal');
    doc.text(orgAddress ? `${orgName} — ${orgAddress}` : orgName, pageWidth / 2, 22, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Periode: ${currentReport.period_label} (${currentReport.start_date} s.d. ${currentReport.end_date})`,
      pageWidth / 2,
      27,
      { align: 'center' }
    );

    doc.setDrawColor(21, 128, 61);
    doc.setLineWidth(0.6);
    doc.line(14, 30, pageWidth - 14, 30);

    // Ringkasan Utama
    const summaryRows = [
      [
        `${formatWeightFixed(currentReport.total_weight)} kg`,
        String(currentReport.total_records),
        currentReport.comparison ? `${formatWeightFixed(currentReport.comparison.previous_total)} kg` : '-',
        currentReport.comparison
          ? `${currentReport.comparison.difference >= 0 ? '+' : ''}${formatWeightFixed(currentReport.comparison.difference)} kg (${currentReport.comparison.percentage_change}%)`
          : '-'
      ]
    ];

    doc.autoTable({
      startY: 34,
      head: [['Total Berat Sampah', 'Jumlah Pencatatan', 'Periode Sebelumnya', 'Perubahan']],
      body: summaryRows,
      theme: 'grid',
      headStyles: { fillColor: [21, 128, 61], halign: 'center', fontSize: 9 },
      bodyStyles: { halign: 'center', fontStyle: 'bold', fontSize: 9.5, textColor: [20, 83, 45] }
    });

    // Rekap Kategori
    let nextY = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(10.5);
    doc.setTextColor(20, 83, 45);
    doc.setFont(undefined, 'bold');
    doc.text('1. Rekapitulasi Berdasarkan Kategori', 14, nextY);

    const catBody = currentReport.category_summary.map((cat, idx) => [
      idx + 1,
      cat.category_name,
      `${formatWeightFixed(cat.total_weight)} kg`,
      cat.record_count,
      `${cat.percentage}%`
    ]);
    catBody.push([
      '',
      'TOTAL',
      `${formatWeightFixed(currentReport.total_weight)} kg`,
      currentReport.total_records,
      currentReport.total_weight > 0 ? '100%' : '0%'
    ]);

    doc.autoTable({
      startY: nextY + 3,
      head: [['No', 'Kategori Sampah', 'Total Berat', 'Jumlah Data', 'Persentase']],
      body: catBody,
      theme: 'grid',
      headStyles: { fillColor: [21, 128, 61], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        2: { halign: 'right' },
        3: { halign: 'center' },
        4: { halign: 'right' }
      },
      didParseCell(data) {
        if (data.section === 'body' && data.row.index === catBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [220, 252, 231];
        }
      }
    });

    // Rincian Jenis Sampah
    nextY = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(10.5);
    doc.setTextColor(20, 83, 45);
    doc.setFont(undefined, 'bold');
    doc.text('2. Rincian Berdasarkan Jenis Sampah', 14, nextY);

    const typeBody =
      currentReport.type_summary.length > 0
        ? currentReport.type_summary.map((t, idx) => [
            idx + 1,
            t.type_name,
            t.category_name,
            `${formatWeightFixed(t.total_weight)} kg`,
            `${t.percentage}%`
          ])
        : [['-', 'Belum ada data pencatatan pada periode ini.', '-', '0,00 kg', '0%']];

    doc.autoTable({
      startY: nextY + 3,
      head: [['No', 'Jenis Sampah', 'Kategori', 'Total Berat', 'Persentase']],
      body: typeBody,
      theme: 'grid',
      headStyles: { fillColor: [21, 128, 61], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        3: { halign: 'right' },
        4: { halign: 'right' }
      }
    });

    // Detail Data Pencatatan
    nextY = doc.lastAutoTable.finalY + 8;
    if (nextY > 250) {
      doc.addPage();
      nextY = 16;
    }
    doc.setFontSize(10.5);
    doc.setTextColor(20, 83, 45);
    doc.setFont(undefined, 'bold');
    doc.text('3. Detail Data Pencatatan', 14, nextY);

    const recBody =
      currentReport.records.length > 0
        ? currentReport.records.map((r, idx) => [
            idx + 1,
            r.record_date,
            r.officer_name,
            r.waste_source,
            r.category_name,
            r.type_name,
            `${formatWeightFixed(r.weight_kg)}`,
            r.notes || '-'
          ])
        : [['-', '-', 'Belum ada data pencatatan.', '-', '-', '-', '0,00', '-']];

    doc.autoTable({
      startY: nextY + 3,
      head: [['No', 'Tanggal', 'Petugas', 'Lokasi', 'Kategori', 'Jenis', 'Berat (kg)', 'Keterangan']],
      body: recBody,
      theme: 'grid',
      headStyles: { fillColor: [21, 128, 61], fontSize: 7.5 },
      bodyStyles: { fontSize: 7.5 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'center', cellWidth: 19 },
        6: { halign: 'right', cellWidth: 18 }
      }
    });

    // Tanda Tangan
    let signY = doc.lastAutoTable.finalY + 12;
    if (signY > 265) {
      doc.addPage();
      signY = 20;
    }
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.setFont(undefined, 'normal');
    doc.text(`Dicetak pada: ${formatDateIndo(getTodayDateString())}`, pageWidth - 14, signY, { align: 'right' });
    doc.text('Mengetahui,', pageWidth - 40, signY + 6, { align: 'center' });
    doc.setFont(undefined, 'bold');
    doc.text(managerName, pageWidth - 40, signY + 24, { align: 'center' });

    const safeName = `Laporan_SIMPAS_${currentReport.type}_${currentReport.start_date}_${currentReport.end_date}.pdf`;
    doc.save(safeName);
    showToast('File laporan PDF berhasil diunduh.', 'success');
  }

  // Event listeners
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      switchTab(tab.dataset.type);
      loadReport();
    });
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadReport();
  });

  btnExportExcel.addEventListener('click', exportExcel);
  btnExportPdf.addEventListener('click', exportPdf);
  btnPrint.addEventListener('click', () => window.print());

  initFilterDefaults();
  switchTab('weekly');
  loadReport();
})();
