import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import * as XLSX from 'xlsx';
import { sanitizeExcelRows } from '../../core/utils/excel-sanitize';
import { CoeService, CoeCenterDto, CoePatientCaseDto, CoeDrillKey, COE_DRILLS } from '../../core/services/coe.service';
import { AuthService } from '../../core/services/auth.service';
import { UserManagementService, HospitalSiteDto } from '../../core/services/user-management.service';
import { NotificationService } from '../../core/services/notification.service';
import { DashboardService } from '../../core/services/dashboard.service';

@Component({
  selector: 'app-coe-tracker',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrls: ['../nsi-audit/nsi-audit.component.css'],
  styles: [`
    .banner-actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .btn-secondary-banner {
      display: inline-flex; align-items: center; gap: 0.45rem;
      background: rgba(255, 255, 255, 0.1); color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.22);
      padding: 0.7rem 1.05rem; border-radius: 0.5rem;
      font-weight: 600; font-size: 0.85rem; cursor: pointer; text-decoration: none;
      transition: all 0.2s;
    }
    .btn-secondary-banner:hover { background: rgba(255, 255, 255, 0.18); }
    .btn-secondary-banner:disabled { opacity: 0.5; cursor: not-allowed; }
    .overdue-row { background: rgba(254, 226, 226, 0.35); }
    .btn-danger-outline {
      display: inline-flex; align-items: center; gap: 0.3rem;
      background: #ffffff; color: #e11d48; border: 1px solid #fecdd3;
      padding: 0.4rem 0.7rem; border-radius: 0.375rem;
      font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: all 0.2s;
    }
    .btn-danger-outline:hover { background: #fff1f2; border-color: #fda4af; }
    /* Follow-up inline action buttons */
    .fu-btn { padding: 2px 7px; border-radius: 5px; font-size: 10px; font-weight: 700; cursor: pointer; border: none; transition: opacity 0.15s; }
    .fu-btn:hover { opacity: 0.8; }
    .fu-btn-attended { background: #dcfce7; color: #15803d; }
    .fu-btn-noshow { background: #fee2e2; color: #b91c1c; }
    .fu-btn-reschedule { background: #f1f5f9; color: #334155; border: 1px solid #e2e8f0; }
    .fu-btn-set { background: #0284c7; color: #fff; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; }
    /* Pagination */
    .pagination-bar { display:flex; align-items:center; justify-content:space-between; padding:10px 16px; border-top:1px solid #f1f5f9; font-size:12px; color:#64748b; }
    /* Sticky columns */
    .sticky-left { position:sticky; left:0; background:var(--bg-card, #fff); z-index:2; }
    .sticky-left-2 { position:sticky; left:44px; background:var(--bg-card, #fff); z-index:2; }
    .sticky-right { position:sticky; right:0; background:var(--bg-card, #fff); z-index:2; box-shadow:-2px 0 6px rgba(0,0,0,0.05); }
    tbody tr:hover .sticky-left,
    tbody tr:hover .sticky-left-2,
    tbody tr:hover .sticky-right { background:#f8fafc; }
    tbody tr.overdue-row .sticky-left,
    tbody tr.overdue-row .sticky-left-2,
    tbody tr.overdue-row .sticky-right { background:rgba(254,226,226,0.35); }
    .pagination-info { font-size:12px; color:#64748b; }
    .pagination-controls { display:flex; gap:4px; align-items:center; }
    .page-btn { min-width:32px; height:32px; padding:0 8px; border-radius:6px; border:1px solid #e2e8f0; background:#fff; color:#334155; font-size:12px; font-weight:600; cursor:pointer; transition:all 0.15s; display:flex; align-items:center; justify-content:center; }
    .page-btn:hover:not(:disabled) { background:#f8fafc; border-color:#0284c7; color:#0284c7; }
    .page-btn.active { background:#0284c7; color:#fff; border-color:#0284c7; }
    .page-btn:disabled { opacity:0.4; cursor:not-allowed; }
    .page-ellipsis { padding:0 4px; color:#94a3b8; font-size:12px; }
    .page-size-select { height:32px; padding:0 8px; border-radius:6px; border:1px solid #e2e8f0; background:#fff; font-size:12px; color:#334155; cursor:pointer; }
    .section-divider-title {
      grid-column: 1 / -1; font-size: 0.78rem; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.05em; color: #0284c7;
      padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; margin-top: 6px;
    }
    .full-col { grid-column: 1 / -1; }
    .btn-modal-cancel {
      padding: 0.55rem 1.1rem; border-radius: 0.5rem; border: 1px solid #cbd5e1;
      background: #ffffff; color: #334155; font-weight: 600; font-size: 0.85rem; cursor: pointer;
    }
    .btn-modal-save {
      padding: 0.55rem 1.25rem; border-radius: 0.5rem; border: none;
      background: #0284c7; color: #ffffff; font-weight: 700; font-size: 0.85rem; cursor: pointer;
    }
    .btn-modal-save:hover { background: #0369a1; }
    .center-inline-card {
      background: var(--bg-card, #ffffff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 0.75rem;
      padding: 1rem 1.25rem; margin-bottom: 1rem;
      display: grid; grid-template-columns: 1fr 1.6fr 2fr auto; gap: 0.75rem; align-items: end;
    }
    /* Clean Single-Line Toolbar + Collapsible Filter Drawer */
    .clean-toolbar-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 0.75rem;
      padding: 0.75rem 1rem;
      margin-bottom: 1rem;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }
    .toolbar-main-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex: 1;
      justify-content: flex-end;
      min-width: 280px;
    }
    .search-field-wrap {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: var(--bg-main, #f8fafc);
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 0.5rem;
      padding: 0 0.75rem;
      height: 38px;
      width: 100%;
      max-width: 320px;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .search-field-wrap:focus-within {
      background: var(--bg-card, #ffffff);
      border-color: #0284c7;
      box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.12);
    }
    .search-field-wrap svg { color: #94a3b8; flex-shrink: 0; }
    .search-field-wrap input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 0.825rem;
      color: var(--text-primary, #0f172a);
    }
    .clear-search-btn {
      border: none; background: none; color: #94a3b8; cursor: pointer; font-size: 1rem; line-height: 1; padding: 0 2px;
    }
    .btn-filter-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      height: 38px;
      padding: 0 0.85rem;
      border-radius: 0.5rem;
      border: 1px solid var(--border-color, #cbd5e1);
      background: var(--bg-card, #ffffff);
      color: var(--text-secondary, #334155);
      font-size: 0.825rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s;
    }
    .btn-filter-toggle:hover { background: var(--bg-main, #f8fafc); border-color: #94a3b8; }
    .btn-filter-toggle.active {
      background: #f0f9ff;
      border-color: #38bdf8;
      color: #0284c7;
    }
    .filter-count-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: #0284c7;
      color: #ffffff;
      font-size: 0.7rem;
      font-weight: 700;
    }
    .btn-reset-text {
      border: none;
      background: transparent;
      color: #e11d48;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0 0.4rem;
      white-space: nowrap;
    }
    .btn-reset-text:hover { text-decoration: underline; }
    .filter-drawer-grid {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border-color, #f1f5f9);
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 0.75rem;
    }
    .drawer-field {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }
    .drawer-field label {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
    }
    .drawer-field select {
      height: 36px;
      padding: 0 0.65rem;
      border-radius: 0.45rem;
      border: 1px solid var(--border-color, #cbd5e1);
      background: var(--bg-main, #f8fafc);
      color: var(--text-primary, #0f172a);
      font-size: 0.8125rem;
      outline: none;
      width: 100%;
    }
    .drawer-field select:focus { border-color: #0284c7; background: #ffffff; }
    .date-period-bar {
      margin-top: 0.65rem;
      padding-top: 0.65rem;
      border-top: 1px solid var(--border-color, #f1f5f9);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .date-period-inputs {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .period-title {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-secondary, #475569);
      margin-right: 0.25rem;
    }
    .date-inline-field {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      background: var(--bg-main, #f8fafc);
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 0.45rem;
      padding: 0 0.55rem;
      height: 34px;
      font-size: 0.78rem;
      color: var(--text-secondary, #64748b);
    }
    .date-inline-field input[type="date"] {
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-primary, #0f172a);
    }
    .date-sep { font-size: 0.78rem; color: #94a3b8; font-weight: 600; }
    .date-period-actions {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
    }
    .period-active-badge {
      font-size: 0.75rem;
      font-weight: 600;
      color: #0369a1;
      background: #e0f2fe;
      border: 1px solid #bae6fd;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
    }
    .period-quick-btn {
      height: 30px;
      padding: 0 0.7rem;
      border-radius: 0.4rem;
      border: 1px solid var(--border-color, #cbd5e1);
      background: var(--bg-card, #ffffff);
      color: var(--text-secondary, #334155);
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .period-quick-btn:hover { border-color: #0284c7; color: #0284c7; }
    .period-quick-btn.active {
      background: #0284c7;
      border-color: #0284c7;
      color: #ffffff;
    }
    @media (max-width: 900px) {
      .form-grid-3, .center-inline-card { grid-template-columns: 1fr; }
      .search-field-wrap { max-width: none; }
    }
  `],
  template: `
    <div class="nsi-container">

      <!-- 1. Top Banner / Header (Identical Pattern to NSI Audit) -->
      <div class="nsi-header-banner">
        <div class="banner-title-col">
          <div class="banner-badge">Centre of Excellence (CoE) • Patient Navigation</div>
          <h1 class="banner-title">Modul Patient Navigator Case Tracker</h1>
          <p class="banner-desc">
            Pencatatan episode peluang navigasi pasien lintas layanan unggulan RS, pemantauan jadwal tindak lanjut, evaluasi konversi &amp; leakage recovery, serta jejak audit terintegrasi.
          </p>
        </div>

        <div class="banner-actions">
          <a routerLink="/coe/dashboard" class="btn-secondary-banner">
            📊 Dashboard CoE
          </a>
          <button type="button" class="btn-secondary-banner" (click)="exportExcel()" [disabled]="cases.length === 0">
            📥 Export Excel
          </button>
          <a routerLink="/coe/tracker/input" class="btn-primary-action" style="text-decoration:none;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span>+ Input Kasus Baru</span>
          </a>
        </div>
      </div>

      <!-- 2. Summary KPI Cards (Identical Pattern to NSI Audit) -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon-box bg-blue">📋</div>
          <div class="kpi-details">
            <span class="kpi-label">Total Episode Kasus</span>
            <span class="kpi-value">{{ cases.length }}</span>
            <span class="kpi-hint">{{ periodLabel }}</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box bg-emerald">✓</div>
          <div class="kpi-details">
            <span class="kpi-label">Converted &amp; Recovered</span>
            <span class="kpi-value success">{{ successCount }}</span>
            <span class="kpi-hint">Berhasil konversi / pulih</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box bg-amber">⏳</div>
          <div class="kpi-details">
            <span class="kpi-label">Kasus Open / Pending</span>
            <span class="kpi-value warning">{{ openCount }}</span>
            <span class="kpi-hint">Dalam pemantauan aktif</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box bg-purple">🔔</div>
          <div class="kpi-details">
            <span class="kpi-label">Follow-up Overdue</span>
            <span class="kpi-value purple">{{ overdueCount }}</span>
            <span class="kpi-hint">Melewati jadwal kontak</span>
          </div>
        </div>
      </div>

      <!-- 3. Clean Single-Row Toolbar + Collapsible Filter Drawer -->
      <div class="clean-toolbar-card">
        <div class="toolbar-main-row">
          <div class="tab-pill-group">
            <button type="button" class="tab-pill" [class.active]="activeTab === 'cases'" (click)="activeTab = 'cases'">
              📋 Daftar Kasus Pasien ({{ cases.length }})
            </button>
            @if (authService.canManageCoeCenters) {
              <button type="button" class="tab-pill" [class.active]="activeTab === 'centers'" (click)="switchToCentersTab()">
                ⭐ Master Referensi CoE ({{ allCenters.length || centers.length }})
              </button>
            }
          </div>

          @if (activeTab === 'cases') {
            <div class="toolbar-right">
              <div class="search-field-wrap">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input
                  type="text"
                  [(ngModel)]="search"
                  (keyup.enter)="loadCases()"
                  (ngModelChange)="onSearchInput()"
                  placeholder="Cari Case ID, pasien, No. RM, dokter..."
                />
                @if (search) {
                  <button type="button" class="clear-search-btn" (click)="search = ''; loadCases()" title="Bersihkan pencarian">&times;</button>
                }
              </div>

              <button type="button" class="btn-filter-toggle" [class.active]="showFilters || activeFilterCount > 0" (click)="showFilters = !showFilters">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
                <span>Filter</span>
                @if (activeFilterCount > 0) {
                  <span class="filter-count-badge">{{ activeFilterCount }}</span>
                }
              </button>

              @if (activeFilterCount > 0 || search || drill || !isDefaultCurrentMonth) {
                <button type="button" class="btn-reset-text" (click)="resetFilters()">Reset</button>
              }
            </div>
          }
        </div>

        @if (activeTab === 'cases') {
          <div class="date-period-bar">
            <div class="date-period-inputs">
              <span class="period-title">📅 Periode Tanggal:</span>
              <label class="date-inline-field">
                <span>Dari</span>
                <input type="date" [(ngModel)]="filterStartDate" (change)="loadCases()" />
              </label>
              <span class="date-sep">s/d</span>
              <label class="date-inline-field">
                <span>Sampai</span>
                <input type="date" [(ngModel)]="filterEndDate" (change)="loadCases()" />
              </label>
            </div>
            <div class="date-period-actions">
              <span class="period-active-badge">{{ periodLabel }}</span>
              <button type="button" class="period-quick-btn" [class.active]="isDefaultCurrentMonth" (click)="applyCurrentMonth()">
                Bulan Ini
              </button>
              <button type="button" class="period-quick-btn" [class.active]="!filterStartDate && !filterEndDate" (click)="clearDates()">
                Semua Periode
              </button>
            </div>
          </div>
        }

        @if (activeTab === 'cases' && drill) {
          <div class="date-period-bar">
            <span class="period-title">🔎 Dari Dashboard: {{ drillLabel }} — {{ cases.length }} kasus</span>
            <button type="button" class="period-quick-btn" (click)="clearDrill()">✕ Hapus filter ini</button>
          </div>
        }

        @if (activeTab === 'cases' && showFilters) {
          <div class="filter-drawer-grid">
            <div class="drawer-field">
              <label>Layanan CoE</label>
              <select [(ngModel)]="filterCoeId" (change)="loadCases()">
                <option value="">Semua CoE</option>
                @for (c of centers; track c.id) {
                  <option [value]="c.id">{{ c.name }}</option>
                }
              </select>
            </div>

            <div class="drawer-field">
              <label>Opportunity Type</label>
              <select [(ngModel)]="filterOpportunity" (change)="loadCases()">
                <option value="">Semua Opportunity</option>
                @for (o of coeService.opportunityTypes; track o) {
                  <option [value]="o">{{ o }}</option>
                }
              </select>
            </div>

            <div class="drawer-field">
              <label>Outcome</label>
              <select [(ngModel)]="filterOutcome" (change)="loadCases()">
                <option value="">Semua Outcome</option>
                @for (oc of coeService.outcomes; track oc) {
                  <option [value]="oc">{{ oc }}</option>
                }
              </select>
            </div>

            <div class="drawer-field">
              <label>Status Kasus</label>
              <select [(ngModel)]="filterStatus" (change)="loadCases()">
                <option value="">Semua Status</option>
                @for (st of coeService.caseStatuses; track st) {
                  <option [value]="st">{{ st }}</option>
                }
              </select>
            </div>
          </div>
        }
      </div>

      <!-- TAB 1: PATIENT TRACKER TABLE -->
      @if (activeTab === 'cases') {
        <div class="table-card">
          <div class="table-responsive">
            <table class="nsi-table">
              <thead>
                <tr>
                  <th class="sticky-left" style="width:44px; text-align:center;">No.</th>
                  <th class="sticky-left-2" style="min-width:160px;">Case ID &amp; Tanggal</th>
                  <th>Rumah Sakit</th>
                  <th style="min-width:160px;">Identitas Pasien</th>
                  <th style="min-width:160px;">Layanan CoE &amp; DPJP</th>
                  <th style="min-width:160px;">Opportunity &amp; Rujukan</th>
                  <th>Navigator</th>
                  <th style="text-align:center; min-width:100px;">Appointment</th>
                  <th style="text-align:center; min-width:110px;">Outcome</th>
                  <th style="text-align:center; min-width:110px;">Status Kasus</th>
                  <th style="min-width:160px;">Follow-up Berikutnya</th>
                  <th class="sticky-right" style="text-align:right; min-width:110px;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                @if (loading) {
                  <tr>
                    <td colspan="12" style="text-align:center; padding:2rem; color:#64748b;">
                      Memuat data Patient Tracker...
                    </td>
                  </tr>
                } @else if (cases.length === 0) {
                  <tr>
                    <td colspan="12" style="text-align:center; padding:2.5rem; color:#64748b;">
                      Belum ada data kasus CoE pada filter yang dipilih. Silakan klik <strong>"+ Input Kasus Baru"</strong> untuk memulai.
                    </td>
                  </tr>
                } @else {
                  @for (c of pagedCases; track c.id; let idx = $index) {
                    <tr class="hover-row"
                        [class.overdue-row]="c.isFollowUpOverdue && !c.isFollowUpRecord"
                        [style.background]="c.isFollowUpRecord ? 'rgba(224, 242, 254, 0.5)' : ''"
                        [style.border-left]="c.isFollowUpRecord ? '3px solid #38bdf8' : ''">
                      <td class="sticky-left" style="text-align:center; color:#94a3b8; font-size:11px; font-weight:600; white-space:nowrap;">
                        {{ (currentPage - 1) * pageSize + idx + 1 }}
                      </td>
                      <td class="sticky-left-2" style="white-space:nowrap;">
                        @if (c.isFollowUpRecord) {
                          <div style="font-size:10px; color:#0284c7; font-weight:700; margin-bottom:2px;">↳ FOLLOW-UP</div>
                        }
                        <div style="font-family:monospace; font-weight:700; color:#0284c7; font-size:12px;">{{ c.caseCode }}</div>
                        <div style="font-size:0.75rem; color:#64748b;">{{ c.dateIdentified | date:'dd MMM yyyy' }}</div>
                      </td>
                      <td>
                        <span class="unit-badge">{{ c.hospitalSiteCode }}</span>
                        <div style="font-size:0.74rem; color:#64748b; margin-top:2px;">{{ c.hospitalSiteName }}</div>
                      </td>
                      <td>
                        <div style="font-weight:700; color:var(--text-primary, #0f172a);">{{ c.patientName }}</div>
                        <div style="font-size:0.75rem; color:#64748b;">
                          RM: <span style="font-family:monospace;">{{ c.medicalRecord }}</span>
                          @if (c.age !== null && c.age !== undefined) { <span> • {{ c.age }} th</span> }
                        </div>
                        @if (c.diagnosis) {
                          <div style="font-size:0.74rem; color:#475569; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" [title]="c.diagnosis">
                            Dx: {{ c.diagnosis }}
                          </div>
                        }
                      </td>
                      <td>
                        <div style="font-weight:600; color:#0284c7;">{{ c.coeCenterName }}</div>
                        <div style="font-size:0.75rem; color:#64748b;">{{ c.doctorName || '-' }}</div>
                      </td>
                      <td>
                        <div style="font-weight:600;">{{ c.opportunityType }}</div>
                        <div style="font-size:0.74rem; color:#64748b;">{{ c.serviceDepartment || '-' }} • {{ c.referralDisplay }}</div>
                      </td>
                      <td>
                        <div style="font-weight:500;">{{ c.patientNavigator || '-' }}</div>
                        @if (c.lastContactDate) {
                          <div style="font-size:0.72rem; color:#94a3b8;">Kontak: {{ c.lastContactDate | date:'dd/MM/yy' }}</div>
                        }
                      </td>
                      <td style="text-align:center;">
                        <span class="status-badge" [ngClass]="getAppointmentBadgeClass(c.appointmentStatus)">
                          {{ c.appointmentStatus }}
                        </span>
                      </td>
                      <td style="text-align:center;">
                        <span class="status-badge" [ngClass]="getOutcomeBadgeClass(c.outcome)">
                          {{ c.outcome }}
                        </span>
                      </td>
                      <td style="text-align:center; white-space:nowrap;">
                        <span class="status-badge" [ngClass]="getCaseStatusBadgeClass(c.caseStatus)">
                          {{ c.caseStatus }}
                        </span>
                        @if (c.dateClosed) {
                          <div style="font-size:0.72rem; color:#64748b; margin-top:2px;">
                            Closed: {{ c.dateClosed | date:'dd/MM/yy' }}
                          </div>
                        }
                      </td>
                      <!-- Follow-up column: cukup tampilkan NextFollowUpDate -->
                      <td style="min-width:140px; padding:8px 10px; text-align:center;">
                        @if (c.caseStatus === 'Closed') {
                          <span class="status-badge badge-verified" style="font-size:10px;">✓ Selesai</span>
                        } @else if (c.nextFollowUpDate) {
                          @if (c.isFollowUpOverdue) {
                            <div style="font-weight:700; color:#e11d48; font-size:12px;">⚠️ {{ c.nextFollowUpDate | date:'dd MMM yyyy' }}</div>
                            <div style="font-size:10px; color:#e11d48; margin-top:2px;">Jadwal Terlewat</div>
                          } @else {
                            <div style="font-weight:600; color:#0284c7; font-size:12px;">📅 {{ c.nextFollowUpDate | date:'dd MMM yyyy' }}</div>
                            <span class="status-badge badge-l1" style="font-size:9.5px; margin-top:3px;">Scheduled</span>
                          }
                        } @else {
                          <span style="font-size:11px; color:#94a3b8;">—</span>
                        }
                      </td>
                      <td class="sticky-right" style="text-align:right; white-space:nowrap; padding-left:12px;">
                        <div style="display:inline-flex; gap:4px; align-items:center;">
                          <a [routerLink]="['/coe/tracker/edit', c.id]" title="Edit Kasus"
                             style="text-decoration:none; display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; border-radius:6px; border:1px solid #bfdbfe; background:#eff6ff; color:#1d4ed8; transition:all 0.15s;"
                             onmouseover="this.style.background='#dbeafe'" onmouseout="this.style.background='#eff6ff'">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </a>
                          <button type="button" (click)="deleteCase(c)" title="Hapus Kasus"
                             style="display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; border-radius:6px; border:1px solid #fecaca; background:#fff; color:#e11d48; cursor:pointer; transition:all 0.15s;"
                             onmouseover="this.style.background='#fff1f2'" onmouseout="this.style.background='#fff'">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
          <!-- Pagination Footer -->
          @if (cases.length > pageSize) {
            <div class="pagination-bar">
              <div class="pagination-info">
                Menampilkan {{ (currentPage - 1) * pageSize + 1 }}–{{ Math.min(currentPage * pageSize, cases.length) }} dari {{ cases.length }} entri
                <select class="page-size-select" style="margin-left:10px;" [(ngModel)]="pageSize" (ngModelChange)="currentPage=1">
                  <option [value]="10">10 / hal</option>
                  <option [value]="20">20 / hal</option>
                  <option [value]="50">50 / hal</option>
                </select>
              </div>
              <div class="pagination-controls">
                <button class="page-btn" [disabled]="currentPage === 1" (click)="goToPage(currentPage - 1)">‹</button>
                @for (p of pageNumbers; track p) {
                  @if (p === -1) {
                    <span class="page-ellipsis">…</span>
                  } @else {
                    <button class="page-btn" [class.active]="p === currentPage" (click)="goToPage(p)">{{ p }}</button>
                  }
                }
                <button class="page-btn" [disabled]="currentPage === totalPages" (click)="goToPage(currentPage + 1)">›</button>
              </div>
            </div>
          }
        </div>
      }

      <!-- TAB 2: MASTER REFERENSI CoE (Inline Tab Matching Quality Pattern) -->
      @if (activeTab === 'centers' && authService.canManageCoeCenters) {
        <div class="center-inline-card">
          <div class="form-group">
            <label>Kode CoE *</label>
            <input type="text" [(ngModel)]="centerForm.code" class="form-input" placeholder="Contoh: COE-EYE" />
          </div>
          <div class="form-group">
            <label>Nama Centre of Excellence *</label>
            <input type="text" [(ngModel)]="centerForm.name" class="form-input" placeholder="Contoh: Ophthalmology / Eye Center" />
          </div>
          <div class="form-group">
            <label>Deskripsi Layanan</label>
            <input type="text" [(ngModel)]="centerForm.description" class="form-input" placeholder="Contoh: Comprehensive Eye & Retina Care" />
          </div>
          <div style="display:flex; gap:6px;">
            @if (editingCenterId) {
              <button type="button" class="btn-modal-cancel" (click)="cancelEditCenter()">Batal</button>
            }
            <button type="button" class="btn-modal-save" (click)="saveCenter()">
              {{ editingCenterId ? 'Simpan Perubahan' : '+ Tambah CoE' }}
            </button>
          </div>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table class="nsi-table">
              <thead>
                <tr>
                  <th style="width:60px;">Urutan</th>
                  <th style="width:160px;">Kode</th>
                  <th>Nama Centre of Excellence</th>
                  <th>Deskripsi Spesialisasi</th>
                  <th style="text-align:center;">Jumlah Kasus</th>
                  <th style="text-align:center;">Status</th>
                  <th style="text-align:right;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                @for (c of allCenters; track c.id) {
                  <tr class="hover-row">
                    <td style="font-family:monospace;">{{ c.sortOrder }}</td>
                    <td><span class="unit-badge" style="font-family:monospace;">{{ c.code }}</span></td>
                    <td><strong>{{ c.name }}</strong></td>
                    <td style="color:#64748b;">{{ c.description || '-' }}</td>
                    <td style="text-align:center; font-family:monospace; font-weight:600;">{{ c.caseCount ?? 0 }}</td>
                    <td style="text-align:center;">
                      <span class="status-badge" [ngClass]="c.isActive ? 'badge-verified' : 'badge-draft'">
                        {{ c.isActive ? '✓ Aktif' : 'Non-Aktif' }}
                      </span>
                    </td>
                    <td style="text-align:right; white-space:nowrap;">
                      <div style="display:inline-flex; gap:6px;">
                        <button type="button" class="btn-detail" (click)="editCenter(c)">Edit</button>
                        <button type="button" class="btn-danger-outline" (click)="toggleCenterStatus(c)">
                          {{ c.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- MODAL: Create / Edit Patient Case (Matching NSI Modal Design) -->
      @if (caseModalOpen) {
        <div class="modal-backdrop" (click)="closeCaseModal()"></div>
        <div class="modal-dialog modal-xl">
          <div class="modal-content">
            <div class="modal-header">
              <div>
                <h2 class="modal-title">{{ editingCaseId ? '✏️ Edit Kasus Patient Navigator' : '➕ Input Kasus Patient Navigator Baru' }}</h2>
                <p class="modal-subtitle">Lengkapi data identitas pasien, peluang layanan CoE, progres follow-up, dan hasil akhir kasus.</p>
              </div>
              <button type="button" class="modal-close-btn" (click)="closeCaseModal()">&times;</button>
            </div>

            <div class="modal-body">
              <div class="form-grid-3">
                <div class="section-divider-title">1. Identitas Rumah Sakit &amp; Pasien</div>

                <div class="form-group">
                  <label>Rumah Sakit *</label>
                  @if (authService.isCorporate || authService.isAdmin) {
                    <select [(ngModel)]="form.hospitalSiteId" class="form-input">
                      @for (s of sites; track s.id) {
                        <option [value]="s.id">{{ s.name }} ({{ s.code }})</option>
                      }
                    </select>
                  } @else {
                    <input type="text" [value]="authService.currentUser?.hospitalSiteName || ''" class="form-input" disabled />
                  }
                </div>

                <div class="form-group">
                  <label>Date Identified *</label>
                  <input type="date" [(ngModel)]="form.dateIdentified" class="form-input" />
                </div>

                <div class="form-group">
                  <label>Medical Record (No. RM) *</label>
                  <input type="text" [(ngModel)]="form.medicalRecord" class="form-input" placeholder="Contoh: RM-2026001" />
                </div>

                <div class="form-group">
                  <label>Patient Name *</label>
                  <input type="text" [(ngModel)]="form.patientName" class="form-input" placeholder="Nama lengkap pasien" />
                </div>

                <div class="form-group">
                  <label>DOB (Tanggal Lahir)</label>
                  <input type="date" [(ngModel)]="form.dateOfBirth" class="form-input" />
                </div>

                <div class="form-group">
                  <label>Age (Otomatis dari DOB)</label>
                  <input type="text" [value]="computedAge !== null ? computedAge + ' tahun' : '-'" class="form-input" disabled />
                </div>

                <div class="form-group">
                  <label>Diagnosis</label>
                  <input type="text" [(ngModel)]="form.diagnosis" class="form-input" placeholder="Diagnosa medis pasien" />
                </div>

                <div class="form-group">
                  <label>Doctor's Name (DPJP)</label>
                  <input type="text" [(ngModel)]="form.doctorName" class="form-input" placeholder="Nama dokter spesialis" />
                </div>

                <div class="form-group">
                  <label>Patient Navigator</label>
                  <input type="text" [(ngModel)]="form.patientNavigator" class="form-input" placeholder="Nama perawat / navigator" />
                </div>

                <div class="section-divider-title">2. Klasifikasi Layanan CoE, Rujukan &amp; Peluang</div>

                <div class="form-group">
                  <label>Centre of Excellence (CoE) *</label>
                  <select [(ngModel)]="form.coeCenterId" class="form-input">
                    @for (c of centers; track c.id) {
                      <option [value]="c.id">{{ c.name }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Opportunity Type *</label>
                  <select [(ngModel)]="form.opportunityType" class="form-input">
                    @for (o of coeService.opportunityTypes; track o) {
                      <option [value]="o">{{ o }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Service / Department</label>
                  <input type="text" [(ngModel)]="form.serviceDepartment" list="deptList" class="form-input" placeholder="Pilih atau ketik bebas" />
                  <datalist id="deptList">
                    @for (d of coeService.serviceDepartments; track d) {
                      <option [value]="d"></option>
                    }
                  </datalist>
                </div>

                <div class="form-group">
                  <label>Referral Source</label>
                  <select [(ngModel)]="form.referralSource" class="form-input">
                    @for (r of coeService.referralSources; track r) {
                      <option [value]="r">{{ r }}</option>
                    }
                  </select>
                </div>

                @if (form.referralSource === 'Internal') {
                  <div class="form-group">
                    <label>RS Asal Rujukan (Internal Mayapada)</label>
                    <select [(ngModel)]="form.referralSiteId" class="form-input">
                      <option value="">-- Pilih RS Mayapada --</option>
                      @for (s of sites; track s.id) {
                        <option [value]="s.id">{{ s.name }}</option>
                      }
                    </select>
                  </div>
                }

                @if (form.referralSource === 'External') {
                  <div class="form-group">
                    <label>Nama RS / Klinik Luar (External)</label>
                    <input type="text" [(ngModel)]="form.referralExternalName" class="form-input" placeholder="Ketik nama RS/Klinik eksternal" />
                  </div>
                }

                <div class="section-divider-title">3. Progres Follow-Up, Outcome &amp; Penutupan Kasus</div>

                <div class="form-group">
                  <label>Last Contact Date</label>
                  <input type="date" [(ngModel)]="form.lastContactDate" class="form-input" />
                </div>

                <div class="form-group">
                  <label>Appointment Status</label>
                  <select [(ngModel)]="form.appointmentStatus" class="form-input">
                    @for (a of coeService.appointmentStatuses; track a) {
                      <option [value]="a">{{ a }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Outcome (4 Status Utama)</label>
                  <select [(ngModel)]="form.outcome" class="form-input">
                    @for (oc of coeService.outcomes; track oc) {
                      <option [value]="oc">{{ oc }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Case Status</label>
                  <select [(ngModel)]="form.caseStatus" (ngModelChange)="onCaseStatusChange($event)" class="form-input">
                    @for (st of coeService.caseStatuses; track st) {
                      <option [value]="st">{{ st }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Next Follow-up Date</label>
                  <input type="date" [(ngModel)]="form.nextFollowUpDate" class="form-input" />
                </div>

                @if (form.caseStatus === 'Closed') {
                  <div class="form-group">
                    <label>Closure Reason</label>
                    <select [(ngModel)]="form.closureReason" class="form-input">
                      <option value="">-- Pilih Closure Reason --</option>
                      @for (cr of coeService.closureReasons; track cr) {
                        <option [value]="cr">{{ cr }}</option>
                      }
                    </select>
                  </div>

                  <div class="form-group">
                    <label>Date Closed</label>
                    <input type="date" [(ngModel)]="form.dateClosed" class="form-input" />
                  </div>
                }

                <div class="form-group full-col">
                  <label>Catatan Tindak Lanjut (Notes)</label>
                  <textarea rows="2" [(ngModel)]="form.notes" class="form-input" placeholder="Catatan komunikasi pasien, kendala penjadwalan, atau tindak lanjut klinis..."></textarea>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn-modal-cancel" (click)="closeCaseModal()">Batal</button>
              <button type="button" class="btn-modal-save" [disabled]="saving" (click)="saveCase()">
                {{ saving ? 'Menyimpan...' : (editingCaseId ? '✓ Simpan Perubahan' : '✓ Simpan Kasus Baru') }}
              </button>
            </div>
          </div>
        </div>
      }

    </div>
  `
})
export class CoeTrackerComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  readonly Math = Math; // expose Math to template
  activeTab: 'cases' | 'centers' = 'cases';
  cases: CoePatientCaseDto[] = [];
  centers: CoeCenterDto[] = [];
  allCenters: CoeCenterDto[] = [];
  sites: HospitalSiteDto[] = [];

  loading = true;
  saving = false;
  showFilters = false;
  private searchTimer: any = null;

  // Pagination
  currentPage = 1;
  pageSize = 10;

  search = '';
  filterSiteId = '';
  filterCoeId = '';
  filterOpportunity = '';
  filterStatus = '';
  filterOutcome = '';
  filterStartDate = '';
  filterEndDate = '';

  // Filter dari angka Dashboard CoE (query params)
  drill: CoeDrillKey | null = null;
  drillNavigator = '';
  private drillOpportunity = '';
  private drillSiteId = '';

  caseModalOpen = false;
  editingCaseId: string | null = null;
  form: any = {};

  editingCenterId: string | null = null;
  centerForm = { code: '', name: '', description: '', sortOrder: 0, isActive: true };

  constructor(
    public coeService: CoeService,
    public authService: AuthService,
    private userService: UserManagementService,
    private notify: NotificationService,
    private dashboardService: DashboardService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    const def = this.coeService.getCurrentMonthDateRange();
    this.filterStartDate = def.startDate;
    this.filterEndDate = def.endDate;

    this.loadCenters();
    if (this.authService.canManageCoeCenters) {
      this.loadAllCenters();
    }
    this.userService.getSites().subscribe({
      next: res => this.sites = res,
      error: () => {}
    });
    // Emit pertama sinkron: hanya set state, load dilakukan oleh subscription site di bawah
    let initialized = false;
    this.route.queryParamMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.applyDrillParams(params);
        if (initialized) this.loadCases();
      });
    initialized = true;
    // Reload saat navbar site selector berubah
    let navbarSiteId = this.dashboardService.getSelectedSiteId();
    this.dashboardService.selectedSiteId$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        const siteId = this.dashboardService.getSelectedSiteId();
        if (siteId !== navbarSiteId) this.drillSiteId = '';
        navbarSiteId = siteId;
        this.loadCases();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get drillLabel(): string {
    if (!this.drill) return '';
    const opportunity = this.drillOpportunity ? ` • ${this.drillOpportunity}` : '';
    const siteName = this.sites.find(s => s.id === this.drillSiteId)?.name;
    const site = siteName ? ` • ${siteName}` : '';
    const navigator = this.drillNavigator ? ` • Navigator: ${this.drillNavigator}` : '';
    return COE_DRILLS[this.drill].label + opportunity + site + navigator;
  }

  private applyDrillParams(params: ParamMap): void {
    const key = params.get('drill');
    this.drill = key && key in COE_DRILLS ? key as CoeDrillKey : null;
    this.drillNavigator = this.drill ? params.get('navigator') ?? '' : '';
    const previousOpportunity = this.drillOpportunity;
    this.drillOpportunity = this.drill ? params.get('opp') ?? '' : '';
    this.drillSiteId = this.drill ? params.get('site') ?? '' : '';
    if (!this.drill) {
      if (previousOpportunity) this.filterOpportunity = '';
      return;
    }

    this.activeTab = 'cases';
    this.search = '';
    this.filterOpportunity = this.drillOpportunity;
    this.filterOutcome = '';
    this.filterStatus = '';
    this.filterCoeId = params.get('coe') ?? '';
    this.filterStartDate = params.get('from') ?? '';
    this.filterEndDate = params.get('to') ?? '';
  }

  clearDrill(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  get successCount(): number {
    return this.cases.filter(c => c.outcome === 'Converted' || c.outcome === 'Recovered').length;
  }

  get openCount(): number {
    return this.cases.filter(c => c.caseStatus !== 'Closed').length;
  }

  get overdueCount(): number {
    return this.cases.filter(c => c.isFollowUpOverdue).length;
  }

  get mainCaseCount(): number {
    return this.cases.filter(c => !c.isFollowUpRecord).length;
  }

  get totalPages(): number {
    return Math.ceil(this.cases.length / this.pageSize);
  }

  get pagedCases(): CoePatientCaseDto[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.cases.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    const total = this.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    // Show: 1 ... prev current next ... last
    const pages: number[] = [1];
    if (this.currentPage > 3) pages.push(-1); // ellipsis
    for (let i = Math.max(2, this.currentPage - 1); i <= Math.min(total - 1, this.currentPage + 1); i++) {
      pages.push(i);
    }
    if (this.currentPage < total - 2) pages.push(-1); // ellipsis
    pages.push(total);
    return pages;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
  }

  get activeFilterCount(): number {
    let n = 0;
    if (this.filterCoeId) n++;
    if (this.filterOpportunity) n++;
    if (this.filterOutcome) n++;
    if (this.filterStatus) n++;
    return n;
  }

  onSearchInput(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadCases(), 300);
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
    this.loadCases();
  }

  clearDates(): void {
    this.filterStartDate = '';
    this.filterEndDate = '';
    this.loadCases();
  }

  resetFilters(): void {
    const def = this.coeService.getCurrentMonthDateRange();
    this.search = '';
    this.filterCoeId = '';
    this.filterOpportunity = '';
    this.filterOutcome = '';
    this.filterStatus = '';
    this.filterStartDate = def.startDate;
    this.filterEndDate = def.endDate;
    if (this.drill) {
      this.clearDrill();
    } else {
      this.loadCases();
    }
  }

  get computedAge(): number | null {
    if (!this.form.dateOfBirth) return null;
    const dob = new Date(this.form.dateOfBirth);
    if (isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age < 0 ? 0 : age;
  }

  getAppointmentBadgeClass(status: string): string {
    switch (status) {
      case 'Attended': return 'badge-verified';
      case 'Scheduled': return 'badge-l1';
      case 'Pending': return 'badge-submitted';
      case 'No-show':
      case 'Cancelled': return 'badge-rejected';
      default: return 'badge-draft';
    }
  }

  getOutcomeBadgeClass(outcome: string): string {
    switch (outcome) {
      case 'Converted': return 'badge-verified';
      case 'Recovered': return 'badge-l1';
      case 'Pending': return 'badge-submitted';
      case 'Not Converted': return 'badge-rejected';
      default: return 'badge-draft';
    }
  }

  getCaseStatusBadgeClass(status: string): string {
    switch (status) {
      case 'Closed': return 'badge-verified';
      case 'Open': return 'badge-l1';
      case 'Pending': return 'badge-submitted';
      default: return 'badge-draft';
    }
  }

  switchToCentersTab(): void {
    this.activeTab = 'centers';
    this.loadAllCenters();
  }

  loadCenters(): void {
    this.coeService.getCenters(false).subscribe({
      next: res => this.centers = res,
      error: () => {}
    });
  }

  loadAllCenters(): void {
    this.coeService.getCenters(true).subscribe({
      next: res => this.allCenters = res,
      error: () => {}
    });
  }

  loadCases(): void {
    this.loading = true;
    // Gunakan siteId dari navbar global selector
    const globalSiteId = this.dashboardService.getSelectedSiteId();
    this.coeService.getCases({
      siteId: this.drillSiteId || globalSiteId || undefined,
      coeCenterId: this.filterCoeId || undefined,
      opportunityType: this.filterOpportunity || undefined,
      caseStatus: this.filterStatus || undefined,
      outcome: this.filterOutcome || undefined,
      startDate: this.filterStartDate || undefined,
      endDate: this.filterEndDate || undefined,
      search: this.search || undefined
    }).subscribe({
      next: res => {
        const drill = this.drill ? COE_DRILLS[this.drill] : null;
        const navigator = this.drillNavigator.trim().toLowerCase();
        this.cases = drill
          ? res.filter(c => drill.match(c) && (!navigator || c.patientNavigator.toLowerCase() === navigator))
          : res;
        this.currentPage = 1; // reset ke halaman 1 saat data berubah
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  todayStr(): string {
    return this.coeService.formatLocalDate(new Date());
  }

  openCreateModal(): void {
    this.editingCaseId = null;
    this.form = {
      hospitalSiteId: this.authService.currentUser?.hospitalSiteId || (this.sites[0]?.id ?? ''),
      dateIdentified: this.todayStr(),
      patientName: '',
      medicalRecord: '',
      dateOfBirth: '',
      diagnosis: '',
      doctorName: this.authService.currentUser?.roleName === 'CoeDoctor' ? (this.authService.currentUser?.fullName || '') : '',
      coeCenterId: this.centers[0]?.id ?? '',
      patientNavigator: this.authService.currentUser?.roleName === 'CoeNavigator' ? (this.authService.currentUser?.fullName || '') : '',
      referralSource: 'Internal',
      referralSiteId: this.authService.currentUser?.hospitalSiteId || '',
      referralExternalName: '',
      opportunityType: 'Surgery Conversion',
      serviceDepartment: 'OPD',
      lastContactDate: this.todayStr(),
      appointmentStatus: 'Pending',
      outcome: 'Pending',
      caseStatus: 'Open',
      closureReason: '',
      nextFollowUpDate: '',
      dateClosed: '',
      notes: ''
    };
    this.caseModalOpen = true;
  }

  openEditModal(c: CoePatientCaseDto): void {
    this.editingCaseId = c.id;
    this.form = {
      hospitalSiteId: c.hospitalSiteId,
      dateIdentified: c.dateIdentified ? c.dateIdentified.substring(0, 10) : this.todayStr(),
      patientName: c.patientName,
      medicalRecord: c.medicalRecord,
      dateOfBirth: c.dateOfBirth ? c.dateOfBirth.substring(0, 10) : '',
      diagnosis: c.diagnosis,
      doctorName: c.doctorName,
      coeCenterId: c.coeCenterId,
      patientNavigator: c.patientNavigator,
      referralSource: c.referralSource || 'Internal',
      referralSiteId: c.referralSiteId || '',
      referralExternalName: c.referralExternalName || '',
      opportunityType: c.opportunityType,
      serviceDepartment: c.serviceDepartment,
      lastContactDate: c.lastContactDate ? c.lastContactDate.substring(0, 10) : '',
      appointmentStatus: c.appointmentStatus,
      outcome: c.outcome,
      caseStatus: c.caseStatus,
      closureReason: c.closureReason || '',
      nextFollowUpDate: c.nextFollowUpDate ? c.nextFollowUpDate.substring(0, 10) : '',
      dateClosed: c.dateClosed ? c.dateClosed.substring(0, 10) : '',
      notes: c.notes || ''
    };
    this.caseModalOpen = true;
  }

  closeCaseModal(): void {
    this.caseModalOpen = false;
  }

  onCaseStatusChange(status: string): void {
    if (status === 'Closed' && !this.form.dateClosed) {
      this.form.dateClosed = this.todayStr();
    }
  }

  saveCase(): void {
    if (!this.form.patientName?.trim() || !this.form.medicalRecord?.trim() || !this.form.coeCenterId) {
      this.notify.warning('Nama Pasien, No. RM, dan CoE wajib diisi.');
      return;
    }

    const payload = {
      hospitalSiteId: this.form.hospitalSiteId || null,
      dateIdentified: this.form.dateIdentified,
      patientName: this.form.patientName,
      medicalRecord: this.form.medicalRecord,
      dateOfBirth: this.form.dateOfBirth || null,
      diagnosis: this.form.diagnosis,
      doctorName: this.form.doctorName,
      coeCenterId: this.form.coeCenterId,
      patientNavigator: this.form.patientNavigator,
      referralSource: this.form.referralSource,
      referralSiteId: this.form.referralSource === 'Internal' && this.form.referralSiteId ? this.form.referralSiteId : null,
      referralExternalName: this.form.referralSource === 'External' ? this.form.referralExternalName : null,
      opportunityType: this.form.opportunityType,
      serviceDepartment: this.form.serviceDepartment,
      lastContactDate: this.form.lastContactDate || null,
      appointmentStatus: this.form.appointmentStatus,
      outcome: this.form.outcome,
      caseStatus: this.form.caseStatus,
      closureReason: this.form.caseStatus === 'Closed' ? (this.form.closureReason || null) : null,
      nextFollowUpDate: this.form.nextFollowUpDate || null,
      dateClosed: this.form.caseStatus === 'Closed' ? (this.form.dateClosed || null) : null,
      notes: this.form.notes
    };

    this.saving = true;
    const req$ = this.editingCaseId
      ? this.coeService.updateCase(this.editingCaseId, payload)
      : this.coeService.createCase(payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.caseModalOpen = false;
        this.notify.success(this.editingCaseId ? 'Kasus berhasil diperbarui.' : 'Kasus baru berhasil disimpan.');
        this.loadCases();
      },
      error: (err) => {
        this.saving = false;
        this.notify.error(err.error?.message || 'Gagal menyimpan kasus.');
      }
    });
  }

  async deleteCase(c: CoePatientCaseDto): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Hapus Kasus CoE',
      message: `Yakin menghapus kasus ${c.caseCode} (${c.patientName})?`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      type: 'warning'
    });
    if (!ok) return;

    this.coeService.deleteCase(c.id).subscribe({
      next: () => {
        this.notify.success('Kasus berhasil dihapus.');
        this.loadCases();
      },
      error: err => this.notify.error(err.error?.message || 'Gagal menghapus kasus.')
    });
  }

  editCenter(c: CoeCenterDto): void {
    this.editingCenterId = c.id;
    this.centerForm = { code: c.code, name: c.name, description: c.description, sortOrder: c.sortOrder, isActive: c.isActive };
  }

  cancelEditCenter(): void {
    this.editingCenterId = null;
    this.centerForm = { code: '', name: '', description: '', sortOrder: this.allCenters.length + 1, isActive: true };
  }

  saveCenter(): void {
    if (!this.centerForm.code.trim() || !this.centerForm.name.trim()) {
      this.notify.warning('Kode dan Nama CoE wajib diisi.');
      return;
    }
    const payload = {
      ...this.centerForm,
      sortOrder: this.centerForm.sortOrder || (this.allCenters.length + 1)
    };
    const req$ = this.editingCenterId
      ? this.coeService.updateCenter(this.editingCenterId, payload)
      : this.coeService.createCenter(payload);

    req$.subscribe({
      next: () => {
        this.notify.success('Master CoE berhasil disimpan.');
        this.cancelEditCenter();
        this.loadCenters();
        this.loadAllCenters();
      },
      error: err => this.notify.error(err.error?.message || 'Gagal menyimpan master CoE.')
    });
  }

  toggleCenterStatus(c: CoeCenterDto): void {
    this.coeService.updateCenter(c.id, { ...c, isActive: !c.isActive }).subscribe({
      next: () => {
        this.notify.success('Status master CoE diperbarui.');
        this.loadCenters();
        this.loadAllCenters();
      },
      error: err => this.notify.error(err.error?.message || 'Gagal memperbarui status CoE.')
    });
  }

  exportExcel(): void {
    const rows = this.cases.map(c => ({
      'Case ID': c.caseCode,
      'Rumah Sakit': c.hospitalSiteName,
      'Date Identified': c.dateIdentified?.substring(0, 10) || '',
      'Patient Name': c.patientName,
      'Medical Record': c.medicalRecord,
      'DOB': c.dateOfBirth?.substring(0, 10) || '',
      'Age': c.age ?? '',
      'Diagnosis': c.diagnosis,
      "Doctor's Name": c.doctorName,
      'COE': c.coeCenterName,
      'Patient Navigator': c.patientNavigator,
      'Referral Source': c.referralDisplay,
      'Opportunity Type': c.opportunityType,
      'Service / Department': c.serviceDepartment,
      'Last Contact Date': c.lastContactDate?.substring(0, 10) || '',
      'Appointment Status': c.appointmentStatus,
      'Outcome': c.outcome,
      'Case Status': c.caseStatus,
      'Closure Reason': c.closureReason || '',
      'Next Follow-up Date': c.nextFollowUpDate?.substring(0, 10) || '',
      'Date Closed': c.dateClosed?.substring(0, 10) || '',
      'Notes': c.notes
    }));
    const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Patient Tracker');
    XLSX.writeFile(wb, `AegisMed_CoE_Patient_Tracker_${this.todayStr()}.xlsx`);
  }
}

