(() => {
  const {
    initLayout,
    apiFetch,
    showToast,
    escapeHtml,
    formatWeight,
    formatDateIndo,
    getCategoryBadgeClass,
    getCategoryColor,
    refreshIcons
  } = window.SIMPAS;

  initLayout({
    activePage: 'dashboard',
    title: 'Dashboard',
    subtitle: 'Ringkasan pengelolaan sampah aktual dari database'
  });

  let trendChartInstance = null;
  let categoryChartInstance = null;

  async function loadDashboard() {
    try {
      const { data } = await apiFetch('/api/dashboard');
      const { stats, period_labels, trend, category_composition, recent_records } = data;

      document.getElementById('stat-today').textContent = formatWeight(stats.today_weight);
      document.getElementById('meta-today').textContent = period_labels.today;

      document.getElementById('stat-week').textContent = formatWeight(stats.week_weight);
      document.getElementById('meta-week').textContent = period_labels.week;

      document.getElementById('stat-month').textContent = formatWeight(stats.month_weight);
      document.getElementById('meta-month').textContent = period_labels.month;

      document.getElementById('stat-year').textContent = formatWeight(stats.year_weight);
      document.getElementById('meta-year').textContent = `Tahun ${period_labels.year}`;

      document.getElementById('stat-records').textContent = stats.total_records.toLocaleString('id-ID');
      document.getElementById('meta-records').textContent = `Total akumulasi: ${formatWeight(stats.total_weight)}`;

      if (stats.dominant_type) {
        document.getElementById('stat-dominant').textContent = stats.dominant_type.type_name;
        document.getElementById('meta-dominant').textContent =
          `${stats.dominant_type.category_name} • ${formatWeight(stats.dominant_type.total_weight)}`;
      } else {
        document.getElementById('stat-dominant').textContent = 'Belum ada data';
        document.getElementById('meta-dominant').textContent = 'Mulai catat sampah pertama Anda';
      }

      renderTrendChart(trend);
      renderCategoryChart(category_composition, stats.total_weight);
      renderRecentTable(recent_records);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data dashboard.', 'error');
    }
  }

  function renderTrendChart(trend) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    if (trendChartInstance) trendChartInstance.destroy();

    trendChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: trend.labels,
        datasets: [
          {
            label: 'Total Berat (kg)',
            data: trend.values,
            borderColor: '#15803d',
            backgroundColor: 'rgba(22, 163, 74, 0.14)',
            borderWidth: 2.5,
            pointBackgroundColor: '#15803d',
            pointRadius: 3.5,
            pointHoverRadius: 5.5,
            tension: 0.32,
            fill: true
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

  function renderCategoryChart(composition, totalWeight) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    if (categoryChartInstance) categoryChartInstance.destroy();

    const legendEl = document.getElementById('category-legend');
    const hasData = totalWeight > 0;

    const labels = hasData ? composition.map((c) => c.category_name) : ['Belum ada data'];
    const values = hasData ? composition.map((c) => c.total_weight) : [1];
    const colors = hasData
      ? composition.map((c, idx) => getCategoryColor(c.category_name, idx))
      : ['#e2e8f0'];

    categoryChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: hasData,
            callbacks: {
              label: (context) => {
                const cat = composition[context.dataIndex];
                return ` ${cat.category_name}: ${formatWeight(cat.total_weight)} (${cat.percentage}%)`;
              }
            }
          }
        }
      }
    });

    legendEl.innerHTML = composition
      .map((cat, idx) => {
        const color = getCategoryColor(cat.category_name, idx);
        return `
          <div class="legend-item">
            <span class="legend-left">
              <span class="legend-dot" style="background:${color};"></span>
              <span>${escapeHtml(cat.category_name)}</span>
            </span>
            <span><strong>${escapeHtml(formatWeight(cat.total_weight))}</strong> <span style="color:var(--gray-500);">(${cat.percentage}%)</span></span>
          </div>
        `;
      })
      .join('');
  }

  function renderRecentTable(records) {
    const container = document.getElementById('recent-container');
    if (!records || records.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="inbox"></i>
          <h4>Belum ada data pencatatan sampah</h4>
          <p>Data yang Anda input akan otomatis muncul di sini dan memperbarui seluruh grafik &amp; statistik.</p>
          <a href="/input" class="btn btn-primary btn-sm">
            <i data-lucide="plus-circle"></i>
            <span>Input Data Pertama</span>
          </a>
        </div>
      `;
      refreshIcons();
      return;
    }

    const rowsHtml = records
      .map((row, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="white-space:nowrap;">${escapeHtml(formatDateIndo(row.record_date))}</td>
          <td>${escapeHtml(row.officer_name)}</td>
          <td>${escapeHtml(row.waste_source)}</td>
          <td><span class="badge ${getCategoryBadgeClass(row.category_name)}">${escapeHtml(row.category_name)}</span></td>
          <td>${escapeHtml(row.type_name)}</td>
          <td class="text-right" style="font-weight:700;white-space:nowrap;">${escapeHtml(formatWeight(row.weight_kg))}</td>
        </tr>
      `)
      .join('');

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Tanggal</th>
            <th>Petugas</th>
            <th>Lokasi / Sumber</th>
            <th>Kategori</th>
            <th>Jenis Sampah</th>
            <th class="text-right">Berat (kg)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  loadDashboard();
})();
