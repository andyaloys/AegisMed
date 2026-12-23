import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CoeService, CoeCenterDto, CoeDashboardDto, CoeOpportunityRow, CoeDrillKey } from '../../core/services/coe.service';
import { AuthService, UserProfile } from '../../core/services/auth.service';
import { UserManagementService, HospitalSiteDto } from '../../core/services/user-management.service';
import { DashboardService } from '../../core/services/dashboard.service';

@Component({
  selector: 'app-coe-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrls: ['../nsi-dashboard/nsi-dashboard.component.css'],
  styles: [`
    .kpi-drill { color: inherit; text-decoration: none; cursor: pointer; pointer-events: auto; }
    .kpi-drill:hover { text-decoration: underline; }
    .chip-input-date {
      background: transparent;
      border: none;
      color: #f1f5f9;
      font-size: 0.82rem;
      font-weight: 500;
      outline: none;
      color-scheme: dark;
    }
    .footnote-banner {
      margin-top: 14px;
      padding: 10px 14px;
      border-radius: 8px;
      background: var(--bg-overlay-subtle, #f8fafc);
      border: 1px solid var(--border-color, #e2e8f0);
      font-size: 0.78rem;
      color: var(--text-secondary, #64748b);
      line-height: 1.5;
    }
  `],
  template: `
    <div class="dashboard-page-wrapper" id="coePrintArea">

      <!-- FORMAL HOSPITAL HEADER (PRINT / PDF ONLY) -->
      <div class="hospital-print-header print-only">
        <div class="print-header-top">
          <div class="print-logo-section">
            <div class="print-hospital-badge">
              <div class="brand-text">
                <h2>MAYAPADA HOSPITAL</h2>
                <span>HEALTHCARE GROUP • CENTRE OF EXCELLENCE DEPARTMENT</span>
              </div>
            </div>
          </div>
          <div class="print-doc-meta">
            <div class="doc-badge">DOKUMEN TERKONTROL</div>
            <div class="doc-code">FORM-COE-NAV-REV01</div>
          </div>
        </div>

        <div class="print-title-box">
          <h1 class="print-title">LAPORAN EKSEKUTIF PERFORMA PATIENT NAVIGATOR (CENTRE OF EXCELLENCE)</h1>
          <p class="print-subtitle">Conversion, Leakage Recovery, Appointment Attendance &amp; Case Closure Report</p>
        </div>

        <div class="print-metadata-grid">
          <div class="meta-item">
            <span class="meta-label">Rumah Sakit:</span>
            <span class="meta-val">{{ selectedSiteName }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Centre of Excellence:</span>
            <span class="meta-val">{{ selectedCoeName }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Periode Data:</span>
            <span class="meta-val">{{ periodLabel }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Tanggal Cetak:</span>
            <span class="meta-val">{{ printDate }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Dicetak Oleh:</span>
            <span class="meta-val">{{ currentUser?.fullName || 'Petugas CoE' }} ({{ currentUser?.roleDisplayName || 'Staff' }})</span>
          </div>
        </div>
      </div>

      <!-- 1. HERO HEADER BANNER & FILTER TOOLBAR (Matches NSI & UGD Quality Pattern) -->
      <div class="dash-hero-banner">
        <div class="hero-top-row">
          <div class="hero-title-block">
            <div class="hero-badge-tag">
              <span class="badge-icon">⭐</span>
              <span>CENTRE OF EXCELLENCE (CoE) • PATIENT NAVIGATOR SYSTEM</span>
            </div>
            <h1 class="hero-main-title">Dashboard Performa Centre of Excellence (CoE)</h1>
            <p class="hero-sub-title">
              Monitoring terpusat 9 metrik peluang navigasi pasien (konversi tindakan, recovery pasien berisiko leakage, kehadiran appointment, dan penyelesaian kasus) lintas layanan unggulan RS.
            </p>
          </div>

          <div class="hero-actions-cluster no-print">
            <a routerLink="/coe/tracker/input" class="btn-dash-action primary" title="Input Kasus Patient Tracker Baru">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>Input Kasus Baru</span>
            </a>

            <a routerLink="/coe/tracker" class="btn-dash-action outline" title="Lihat Daftar Patient Tracker">
              <span>Daftar Tracker</span>
            </a>

            <button type="button" class="btn-dash-action outline" (click)="printDashboard()" title="Cetak Laporan ke PDF">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              <span>Cetak PDF</span>
            </button>

            <button type="button" class="btn-dash-action icon-only" (click)="loadDashboard()" title="Segarkan Data Real-Time">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            </button>
          </div>
        </div>

        <!-- Filter Control Bar (Single Clean Row + Optional Advanced Drawer) -->
        <div class="hero-filter-bar no-print" style="justify-content: space-between;">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            @if (!(authService.isCorporate || authService.isAdmin) && currentUser) {
              <div class="fixed-site-pill">
                <span class="site-icon">🏥</span>
                <span class="site-name">{{ currentUser.hospitalSiteName }}</span>
              </div>
            }

            <div class="filter-chip">
              <label class="chip-label">⭐ Layanan CoE:</label>
              <select [(ngModel)]="filterCoeId" (change)="loadDashboard()" class="chip-select">
                <option value="">Semua Centre of Excellence</option>
                @for (c of centers; track c.id) {
                  <option [value]="c.id">{{ c.name }}</option>
                }
              </select>
            </div>

            <div class="filter-chip">
              <label class="chip-label">📅 Dari:</label>
              <input type="date" [(ngModel)]="filterStartDate" (change)="loadDashboard()" class="chip-input-date" />
            </div>

            <div class="filter-chip">
              <label class="chip-label">📅 Sampai:</label>
              <input type="date" [(ngModel)]="filterEndDate" (change)="loadDashboard()" class="chip-input-date" />
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            @if (!isDefaultCurrentMonth) {
              <button type="button" class="btn-dash-action outline" style="padding:7px 12px; font-size:0.78rem;" (click)="applyCurrentMonth()" title="Kembalikan ke tanggal 1 s/d hari ini">
                Bulan Ini
              </button>
            }

            @if (filterStartDate || filterEndDate) {
              <button type="button" class="btn-dash-action outline" style="padding:7px 12px; font-size:0.78rem;" (click)="clearDates()" title="Tampilkan data semua tanggal">
                Semua Periode
              </button>
            }

            <button type="button" class="btn-dash-action outline" style="padding:7px 13px; font-size:0.8rem;" (click)="showMoreFilters = !showMoreFilters">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              <span>Navigator</span>
              @if (extraFilterCount > 0) {
                <span style="background:#38bdf8; color:#0f172a; border-radius:999px; padding:0 6px; font-size:0.7rem; font-weight:800;">{{ extraFilterCount }}</span>
              }
            </button>

            @if (filterCoeId || filterNavigator || !isDefaultCurrentMonth) {
              <button type="button" class="btn-dash-action outline" style="padding:7px 12px; font-size:0.78rem; color:#fda4af; border-color:rgba(253,164,175,0.35);" (click)="resetFilters()">
                ↺ Reset
              </button>
            }
          </div>
        </div>

        @if (showMoreFilters) {
          <div class="hero-filter-bar no-print" style="padding-top:10px;">
            <div class="filter-chip">
              <label class="chip-label">👤 Navigator:</label>
              <select [(ngModel)]="filterNavigator" (change)="loadDashboard()" class="chip-select">
                <option value="">Semua Navigator</option>
                @for (nav of (dashboard?.navigators || []); track nav) {
                  <option [value]="nav">{{ nav }}</option>
                }
              </select>
            </div>
          </div>
        }
      </div>

      <!-- Loading State -->
      @if (loading) {
        <div class="dash-loading-card">
          <div class="spinner-modern"></div>
          <p>Memuat data analitik Centre of Excellence (CoE)...</p>
        </div>
      }

      <!-- Dashboard Content -->
      @if (!loading && dashboard) {
        <div class="dash-content-grid">

          <!-- 2. EXECUTIVE HIGHLIGHT TILES & GAUGE -->
          <div class="exec-metrics-row">

            <!-- Circular Gauge Card: Conversion Rate* -->
            <div class="exec-gauge-card">
              <div class="gauge-card-header">
                <div>
                  <span class="card-tag-sm">CONVERSION RATE *</span>
                  <h2 class="gauge-card-title">Konversi Layanan CoE</h2>
                  <span class="text-xs text-muted">Dari 5 tipe konversi</span>
                </div>
                <span class="benchmark-pill" [class.pass]="dashboard.summary.conversionRate >= 70" [class.fail]="dashboard.summary.conversionRate < 70 && dashboard.summary.conversionDecided > 0">
                  Excl. Pending
                </span>
              </div>

              <div class="gauge-visual-wrap">
                <svg viewBox="0 0 130 130" width="130" height="130" class="gauge-svg">
                  <circle cx="65" cy="65" r="54" fill="none" stroke="#e2e8f0" stroke-width="10" class="gauge-circle-bg" />
                  <circle cx="65" cy="65" r="54" fill="none" stroke-width="10" stroke-linecap="round"
                          class="gauge-circle-progress"
                          [ngClass]="getProgressClass(dashboard.summary.conversionRate)"
                          [style.stroke-dashoffset]="getGaugeDashOffset(dashboard.summary.conversionRate)" />
                </svg>
                <div class="gauge-center-text">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-decided')" title="Lihat daftar kasusnya">
                    <span class="gauge-val" [ngClass]="getScoreTextClass(dashboard.summary.conversionRate)">
                      {{ dashboard.summary.conversionRate }}%
                    </span>
                  </a>
                  <span class="gauge-sub">Converted</span>
                </div>
              </div>

              <div class="gauge-card-footer">
                <span class="text-xs text-muted">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-success')" title="Lihat daftar kasusnya">{{ dashboard.summary.conversionSuccess }} Converted</a>
                  •
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-failed')" title="Lihat daftar kasusnya">{{ dashboard.summary.conversionDecided - dashboard.summary.conversionSuccess }} Lainnya</a>
                </span>
              </div>
            </div>

            <!-- Metric Tile 1: Total Cases -->
            <div class="metric-kpi-card">
              <div class="kpi-header">
                <span class="kpi-tag">TOTAL EPISODE NAVIGASI</span>
                <span class="kpi-icon-box bg-blue">📋</span>
              </div>
              <div class="kpi-body">
                <div class="kpi-val-row">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('all')" title="Lihat daftar kasusnya">
                    <span class="kpi-val">{{ dashboard.summary.totalCases }}</span>
                  </a>
                  <span class="kpi-unit">kasus</span>
                </div>
                <div class="kpi-sub-line">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('success')" title="Lihat daftar kasusnya">
                    <span class="text-emerald font-semibold">{{ dashboard.outcomeSnapshot.converted + dashboard.outcomeSnapshot.recovered }} Berhasil</span>
                  </a>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('not-converted')" title="Lihat daftar kasusnya">
                    <span class="text-muted">• {{ dashboard.outcomeSnapshot.notConverted }} Tidak Converted</span>
                  </a>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('waiting')" title="Lihat daftar kasusnya">
                    <span class="text-muted">• {{ dashboard.outcomeSnapshot.pending }} Menunggu Hasil</span>
                  </a>
                </div>
              </div>
              <div class="kpi-progress-bar">
                <div class="kpi-progress-fill bg-blue" [style.width.%]="dashboard.summary.totalCases > 0 ? 100 : 0"></div>
              </div>
            </div>

            <!-- Metric Tile 2: Leakage Recoveries -->
            <div class="metric-kpi-card">
              <div class="kpi-header">
                <span class="kpi-tag">LEAKAGE RECOVERIES</span>
                <span class="kpi-icon-box bg-emerald">🔄</span>
              </div>
              <div class="kpi-body">
                <div class="kpi-val-row">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('rec-success')" title="Lihat daftar kasusnya">
                    <span class="kpi-val text-emerald">{{ dashboard.summary.leakageRecoveries }}</span>
                  </a>
                  <span class="kpi-unit">recovered</span>
                </div>
                <div class="kpi-sub-line">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('rec-decided')" title="Lihat daftar kasusnya">
                    <span class="text-emerald font-semibold">Recovery Rate: {{ dashboard.summary.recoveryRate }}%</span>
                  </a>
                  <span class="text-muted">• Surgery &amp; Patient Leakage</span>
                </div>
              </div>
              <div class="kpi-progress-bar">
                <div class="kpi-progress-fill bg-emerald" [style.width.%]="dashboard.summary.recoveryRate"></div>
              </div>
            </div>

            <!-- Metric Tile 3: Open / Pending & Follow-up Alert -->
            <div class="metric-kpi-card" [class.alert-border]="dashboard.summary.overdueFollowUps > 0">
              <div class="kpi-header">
                <span class="kpi-tag">OPEN / PENDING CASES</span>
                <span class="kpi-icon-box" [ngClass]="dashboard.summary.overdueFollowUps > 0 ? 'bg-rose' : 'bg-amber'">⏳</span>
              </div>
              <div class="kpi-body">
                <div class="kpi-val-row">
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('active')" title="Lihat daftar kasusnya">
                    <span class="kpi-val" [class.text-rose]="dashboard.summary.overdueFollowUps > 0">{{ dashboard.summary.openPendingCases }}</span>
                  </a>
                  <span class="kpi-unit">aktif</span>
                </div>
                <div class="kpi-sub-line">
                  @if (dashboard.summary.overdueFollowUps > 0) {
                    <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('overdue')" title="Lihat daftar kasusnya">
                      <span class="text-rose font-semibold">⚠️ {{ dashboard.summary.overdueFollowUps }} Follow-up Overdue</span>
                    </a>
                  } @else {
                    <span class="text-emerald font-semibold">✓ Jadwal Follow-up Terkendali</span>
                  }
                </div>
              </div>
              <a routerLink="/coe/tracker" class="kpi-action-link no-print" style="color:#0284c7;">
                Kelola Tindak Lanjut Pasien →
              </a>
            </div>
          </div>

          <!-- 3. TWO-COLUMN BREAKDOWN: CoE CENTERS & CASE OUTCOME SNAPSHOT -->
          <div class="dash-two-col-layout">

            <!-- Left: Capaian per Centre of Excellence -->
            <div class="dash-panel-card" style="margin-bottom:0;">
              <div class="panel-card-header">
                <div>
                  <h2 class="panel-title">Capaian per Centre of Excellence</h2>
                  <span class="panel-subtitle">Distribusi volume kasus dan tingkat konversi tiap layanan unggulan</span>
                </div>
              </div>

              @if (dashboard.coeBreakdown.length === 0) {
                <div style="padding:2rem; text-align:center; color:#94a3b8;">
                  Belum ada data kasus CoE pada periode/filter ini.
                </div>
              } @else {
                <div class="category-breakdown-list">
                  @for (c of dashboard.coeBreakdown; track c.coeCenterId) {
                    <div class="cat-progress-card">
                      <div class="cat-card-header">
                        <div class="cat-info">
                          <span class="cat-code-badge">{{ c.coeCode }}</span>
                          <strong style="font-size:0.9rem; color:var(--text-primary, #0f172a);">{{ c.coeName }}</strong>
                        </div>
                        <div style="text-align:right;">
                          <span class="achievement-badge" [class.met]="c.conversionRate >= 70" [class.unmet]="c.conversionRate < 70 && c.totalCases > 0">
                            {{ c.conversionRate }}% Conv.
                          </span>
                          <div style="font-size:0.72rem; color:#64748b; margin-top:3px;">
                            <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-success', c.coeCenterId)"><strong>{{ c.conversionSuccess }}</strong></a>
                            dari
                            <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-decided', c.coeCenterId)"><strong>{{ c.conversionDecided }}</strong></a>
                            (5 tipe)
                          </div>
                        </div>
                      </div>
                      <div class="kpi-progress-bar" style="margin:6px 0 8px;">
                        <div class="kpi-progress-fill" [ngClass]="c.conversionRate >= 70 ? 'bg-emerald' : 'bg-blue'" [style.width.%]="c.conversionRate"></div>
                      </div>
                      <div style="font-size:0.76rem; color:#64748b; line-height:1.7;">
                        <div>
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('all', c.coeCenterId)"><strong>{{ c.totalCases }}</strong> Kasus</a>
                          • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('converted', c.coeCenterId)"><strong class="text-emerald">{{ c.converted }}</strong> Converted</a>
                          • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('recovered', c.coeCenterId)"><strong>{{ c.recovered }}</strong> Recovered</a>
                          • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('not-converted', c.coeCenterId)"><strong>{{ c.notConverted }}</strong> Tidak Converted</a>
                          • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('waiting', c.coeCenterId)"><strong>{{ c.pending }}</strong> Menunggu Hasil</a>
                        </div>
                        <div>
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('active', c.coeCenterId)"><strong>{{ c.openCases }}</strong> Berkas Belum Ditutup</a>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>

            <!-- Right: Case Outcome Snapshot -->
            <div class="dash-panel-card" style="margin-bottom:0;">
              <div class="panel-card-header">
                <div>
                  <h2 class="panel-title">Case Outcome &amp; Attendance Snapshot</h2>
                  <span class="panel-subtitle">Ringkasan hasil akhir navigasi pasien dan status kehadiran janji temu</span>
                </div>
              </div>

              <div class="kpi-approval-mini-list" style="gap:10px;">
                <!-- Section label: Outcome -->
                <div style="padding:4px 14px 2px; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:#64748b; border-bottom:1px solid #f1f5f9;">
                  OUTCOME KASUS (total: {{ dashboard.outcomeSnapshot.converted + dashboard.outcomeSnapshot.recovered + dashboard.outcomeSnapshot.pending + dashboard.outcomeSnapshot.notConverted }})
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">✓ Converted (Berhasil Konversi Layanan)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('converted')" title="Lihat daftar kasusnya"><span class="appr-pill green">{{ dashboard.outcomeSnapshot.converted }} kasus</span></a>
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">🔄 Recovered (Leakage Berhasil Dipulihkan)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('recovered')" title="Lihat daftar kasusnya"><span class="appr-pill blue">{{ dashboard.outcomeSnapshot.recovered }} kasus</span></a>
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">⏳ Pending (Menunggu Keputusan / Proses)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('waiting')" title="Lihat daftar kasusnya"><span class="appr-pill amber">{{ dashboard.outcomeSnapshot.pending }} kasus</span></a>
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">✗ Not Converted (Tidak Konversi)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('not-converted')" title="Lihat daftar kasusnya"><span class="appr-pill" style="background:#fee2e2; color:#e11d48;">{{ dashboard.outcomeSnapshot.notConverted }} kasus</span></a>
                </div>
                <!-- Section label: Appointments (metrik terpisah) -->
                <div style="padding:4px 14px 2px; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:#64748b; border-bottom:1px solid #f1f5f9; margin-top:4px;">
                  KEHADIRAN JANJI TEMU (metrik terpisah dari outcome)
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">📅 Appointments Attended (Hadir Sesuai Jadwal)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('attended')" title="Lihat daftar kasusnya"><span class="appr-pill purple">{{ dashboard.outcomeSnapshot.appointmentsAttended }} jadwal</span></a>
                </div>
                <div class="appr-item" style="padding:10px 14px;">
                  <span class="appr-label">⚠️ Appointments No-show (Tidak Hadir)</span>
                  <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('no-show')" title="Lihat daftar kasusnya"><span class="appr-pill" style="background:#f1f5f9; color:#475569;">{{ dashboard.outcomeSnapshot.appointmentsNoShow }} jadwal</span></a>
                </div>
              </div>
            </div>

          </div>

          <!-- 4. TABEL PERFORMANCE BY OPPORTUNITY TYPE (9 METRIK STANDAR EXCEL) -->
          <div class="dash-table-card">
            <div class="table-card-header">
              <div class="header-left">
                <h2 class="panel-title">Performance by Opportunity Type (9 Indikator Navigasi CoE)</h2>
                <span class="panel-subtitle">Evaluasi capaian konversi, recovery, kehadiran janji temu, dan penutupan kasus</span>
              </div>

              <div class="table-filter-tabs no-print">
                <button type="button" class="tab-btn" [class.active]="oppCategoryTab === 'ALL'" (click)="oppCategoryTab = 'ALL'">
                  Semua (9)
                </button>
                <button type="button" class="tab-btn" [class.active]="oppCategoryTab === 'CONVERSION'" (click)="oppCategoryTab = 'CONVERSION'">
                  Conversion (5)
                </button>
                <button type="button" class="tab-btn" [class.active]="oppCategoryTab === 'RECOVERY'" (click)="oppCategoryTab = 'RECOVERY'">
                  Leakage Recovery (2)
                </button>
                <button type="button" class="tab-btn" [class.active]="oppCategoryTab === 'OTHER'" (click)="oppCategoryTab = 'OTHER'">
                  Attendance &amp; Closure (2)
                </button>
              </div>
            </div>

            <div class="table-responsive">
              <table class="nsi-dash-table">
                <thead>
                  <tr>
                    <th style="width: 50px; text-align: center;">NO</th>
                    <th>OPPORTUNITY TYPE</th>
                    <th style="width: 160px;">KATEGORI METRIK</th>
                    <th style="width: 130px; text-align: center;">TOTAL CASES</th>
                    <th style="width: 160px; text-align: center;">SUCCESSFUL OUTCOMES</th>
                    <th style="width: 150px; text-align: center;">ELIGIBLE / DECIDED</th>
                    <th style="width: 140px; text-align: center;">SUCCESS RATE</th>
                    <th style="width: 120px; text-align: center;">OPEN CASES</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of filteredOpportunities; track row.opportunityType; let idx = $index) {
                    <tr class="table-row-hover">
                      <td class="text-center font-mono">{{ idx + 1 }}</td>
                      <td>
                        <div class="ind-name-text">{{ row.opportunityType }}</div>
                      </td>
                      <td>
                        <span class="cat-pill">{{ getOpportunityGroupLabel(row.opportunityType) }}</span>
                      </td>
                      <td class="text-center font-mono font-medium">
                        @if (row.totalCases) {
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('all', filterCoeId, row.opportunityType)" title="Lihat daftar kasusnya">{{ row.totalCases }}</a>
                        } @else { 0 }
                      </td>
                      <td class="text-center font-mono font-semibold text-emerald">
                        @if (row.successfulOutcomes) {
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams(successDrill(row.opportunityType), filterCoeId, row.opportunityType)" title="Lihat daftar kasusnya">{{ row.successfulOutcomes }}</a>
                        } @else { 0 }
                      </td>
                      <td class="text-center font-mono">
                        @if (row.eligibleDecided) {
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams(decidedDrill(row.opportunityType), filterCoeId, row.opportunityType)" title="Lihat daftar kasusnya">{{ row.eligibleDecided }}</a>
                        } @else { 0 }
                      </td>
                      <td class="text-center">
                        @if (row.eligibleDecided === 0) {
                          <span class="status-pill gray">0.0%</span>
                        } @else {
                          <span class="achievement-badge" [class.met]="row.successRate >= 70" [class.unmet]="row.successRate < 70">
                            {{ row.successRate }}%
                          </span>
                        }
                      </td>
                      <td class="text-center font-mono">
                        @if (row.openCases) {
                          <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('active', filterCoeId, row.opportunityType)" title="Lihat daftar kasusnya">{{ row.openCases }}</a>
                        } @else { 0 }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div class="footnote-banner">
              <strong>Catatan Metodologi Perhitungan:</strong> Conversion Rate* hanya menghitung 5 kategori konversi (<em>Surgery, Inpatient Admission, OPD Follow-Up, Specialist Referral, Radiology &amp; Laboratory</em>). Kasus dengan <code>Outcome = Pending</code> tidak dimasukkan ke dalam pembagi (<em>Eligible / Decided</em>). <em>Leakage Recovery</em>, <em>Appointment Attendance</em>, dan <em>Pending Patient Closure</em> dihitung masing-masing sesuai definisi metriknya.
            </div>
          </div>

          <!-- 5. PERINGKAT PERFORMA ANTAR RUMAH SAKIT (CORPORATE / HEAD GROUP / ADMIN) -->
          @if ((authService.isCorporate || authService.isAdmin) && dashboard.siteBreakdown.length > 0) {
            <div class="dash-panel-card">
              <div class="panel-card-header">
                <div>
                  <h2 class="panel-title">Peringkat Performa CoE Antar Rumah Sakit</h2>
                  <span class="panel-subtitle">Perbandingan volume navigasi pasien dan tingkat konversi lintas unit Mayapada Hospital Group</span>
                </div>
              </div>

              <div class="unit-ranking-grid">
                @for (s of dashboard.siteBreakdown; track s.siteId; let rank = $index) {
                  <div class="unit-card-rank">
                    <div class="rank-badge" [class.top-1]="rank === 0" [class.top-2]="rank === 1" [class.top-3]="rank === 2">
                      #{{ rank + 1 }}
                    </div>
                    <div class="unit-meta">
                      <span class="unit-name">{{ s.siteName }}</span>
                      <span class="unit-site">
                        {{ s.siteCode }}
                        • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('all', filterCoeId, '', s.siteId)">{{ s.totalCases }} Kasus</a>
                        • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('converted', filterCoeId, '', s.siteId)">{{ s.converted }} Converted</a>
                        • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('recovered', filterCoeId, '', s.siteId)">{{ s.recovered }} Recovered</a>
                        • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('not-converted', filterCoeId, '', s.siteId)">{{ s.notConverted }} Tidak Converted</a>
                        • <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('waiting', filterCoeId, '', s.siteId)">{{ s.pending }} Menunggu Hasil</a>
                      </span>
                    </div>
                    <div class="unit-score-block" style="text-align:right;">
                      <span class="achievement-badge" [class.met]="s.conversionRate >= 70" [class.unmet]="s.conversionRate < 70 && s.totalCases > 0">
                        {{ s.conversionRate }}%
                      </span>
                      <div style="font-size:0.72rem; color:#64748b; margin-top:3px;">
                        <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-success', filterCoeId, '', s.siteId)"><strong>{{ s.conversionSuccess }}</strong></a>
                        dari
                        <a class="kpi-drill" routerLink="/coe/tracker" [queryParams]="drillParams('conv-decided', filterCoeId, '', s.siteId)"><strong>{{ s.conversionDecided }}</strong></a>
                        (5 tipe)
                      </div>
                    </div>
                  </div>
                }
              </div>
            </div>
          }

        </div>
      }
    </div>
  `
})
export class CoeDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  dashboard: CoeDashboardDto | null = null;
  centers: CoeCenterDto[] = [];
  sites: HospitalSiteDto[] = [];
  currentUser: UserProfile | null = null;
  loading = true;

  filterSiteId = '';
  filterCoeId = '';
  filterNavigator = '';
  filterStartDate = '';
  filterEndDate = '';
  showMoreFilters = false;
  oppCategoryTab: 'ALL' | 'CONVERSION' | 'RECOVERY' | 'OTHER' = 'ALL';
  printDate = new Date().toLocaleString('id-ID');

  constructor(
    private coeService: CoeService,
    public authService: AuthService,
    private userService: UserManagementService,
    private dashboardService: DashboardService
  ) {}

  ngOnInit(): void {
    const def = this.coeService.getCurrentMonthDateRange();
    this.filterStartDate = def.startDate;
    this.filterEndDate = def.endDate;

    this.currentUser = this.authService.currentUser;
    this.authService.currentUser$.pipe(takeUntil(this.destroy$)).subscribe(u => this.currentUser = u);

    this.coeService.getCenters(false).subscribe({
      next: res => this.centers = res,
      error: () => {}
    });

    if (this.authService.isCorporate || this.authService.isAdmin) {
      this.userService.getSites().subscribe({
        next: res => this.sites = res,
        error: () => {}
      });
    }

    // Reload saat navbar site selector berubah
    this.dashboardService.selectedSiteId$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadDashboard());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get selectedSiteName(): string {
    if (!this.authService.isCorporate && !this.authService.isAdmin) {
      return this.currentUser?.hospitalSiteName || 'Rumah Sakit';
    }
    const siteId = this.dashboardService.getSelectedSiteId();
    if (!siteId) return 'Semua Rumah Sakit (Mayapada Group)';
    return this.sites.find(s => s.id === siteId)?.name || 'Semua Rumah Sakit';
  }

  get selectedCoeName(): string {
    if (!this.filterCoeId) return 'Semua Centre of Excellence';
    return this.centers.find(c => c.id === this.filterCoeId)?.name || 'Semua CoE';
  }

  get extraFilterCount(): number {
    return this.filterNavigator ? 1 : 0;
  }

  get periodLabel(): string {
    return this.coeService.formatPeriodLabel(this.filterStartDate, this.filterEndDate);
  }

  get isDefaultCurrentMonth(): boolean {
    const def = this.coeService.getCurrentMonthDateRange();
    return this.filterStartDate === def.startDate && this.filterEndDate === def.endDate;
  }

  applyCurrentMonth(): void {
    const def = this.coeService.getCurrentMonthDateRange();
    this.filterStartDate = def.startDate;
    this.filterEndDate = def.endDate;
    this.loadDashboard();
  }

  clearDates(): void {
    this.filterStartDate = '';
    this.filterEndDate = '';
    this.loadDashboard();
  }

  drillParams(drill: CoeDrillKey, coeId = this.filterCoeId, opportunityType = '', siteId = ''): Record<string, string> {
    return {
      drill,
      coe: coeId,
      opp: opportunityType,
      site: siteId,
      navigator: this.filterNavigator,
      from: this.filterStartDate,
      to: this.filterEndDate
    };
  }

  get filteredOpportunities(): CoeOpportunityRow[] {
    const rows = this.dashboard?.performanceByOpportunityType || [];
    if (this.oppCategoryTab === 'ALL') return rows;
    return rows.filter(r => {
      const grp = this.getOpportunityGroup(r.opportunityType);
      return grp === this.oppCategoryTab;
    });
  }

  getOpportunityGroup(opp: string): 'CONVERSION' | 'RECOVERY' | 'OTHER' {
    if (opp.includes('Recovery')) return 'RECOVERY';
    if (opp.includes('Conversion')) return 'CONVERSION';
    return 'OTHER';
  }

  // Kriteria "Successful" dan "Eligible / Decided" per tipe, sama dengan CoeController.GetDashboard
  successDrill(opp: string): CoeDrillKey {
    const group = this.getOpportunityGroup(opp);
    if (group === 'CONVERSION') return 'converted';
    if (group === 'RECOVERY') return 'recovered';
    return opp === 'Appointment Attendance' ? 'attended' : 'closed';
  }

  decidedDrill(opp: string): CoeDrillKey {
    if (this.getOpportunityGroup(opp) !== 'OTHER') return 'decided';
    return opp === 'Appointment Attendance' ? 'attendance-decided' : 'all';
  }

  getOpportunityGroupLabel(opp: string): string {
    const g = this.getOpportunityGroup(opp);
    if (g === 'CONVERSION') return 'Service Conversion';
    if (g === 'RECOVERY') return 'Leakage Recovery';
    return 'Attendance & Closure';
  }

  getGaugeDashOffset(rate: number): number {
    const circumference = 2 * Math.PI * 54; // ~339.29
    const clamped = Math.max(0, Math.min(100, rate || 0));
    return circumference - (clamped / 100) * circumference;
  }

  getProgressClass(rate: number): string {
    if (rate >= 75) return 'progress-emerald';
    if (rate >= 50) return 'progress-blue';
    if (rate > 0) return 'progress-amber';
    return 'progress-blue';
  }

  getScoreTextClass(rate: number): string {
    if (rate >= 75) return 'text-emerald';
    if (rate >= 50) return 'text-blue';
    if (rate > 0) return 'text-amber';
    return 'text-blue';
  }

  printDashboard(): void {
    this.printDate = new Date().toLocaleString('id-ID');
    setTimeout(() => window.print(), 100);
  }

  loadDashboard(): void {
    this.loading = true;
    // Gunakan siteId dari navbar global selector
    const globalSiteId = this.dashboardService.getSelectedSiteId();
    this.coeService.getDashboard({
      siteId: globalSiteId || undefined,
      coeCenterId: this.filterCoeId || undefined,
      navigator: this.filterNavigator || undefined,
      startDate: this.filterStartDate || undefined,
      endDate: this.filterEndDate || undefined
    }).subscribe({
      next: res => {
        this.dashboard = res;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  resetFilters(): void {
    const def = this.coeService.getCurrentMonthDateRange();
    this.filterCoeId = '';
    this.filterNavigator = '';
    this.filterStartDate = def.startDate;
    this.filterEndDate = def.endDate;
    this.loadDashboard();
  }
}
