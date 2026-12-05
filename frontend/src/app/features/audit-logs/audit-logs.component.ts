import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CoeService, AuditLogDto } from '../../core/services/coe.service';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrls: ['../nsi-audit/nsi-audit.component.css'],
  template: `
    <div class="nsi-container">
      <div class="nsi-header-banner">
        <div class="banner-title-col">
          <div class="banner-badge">Administration • Security &amp; Audit Trail</div>
          <h1 class="banner-title">Riwayat Audit Logs Aktivitas Sistem</h1>
          <p class="banner-desc">
            Jejak audit terpusat untuk memantau aktivitas login pengguna, penambahan, perubahan, serta penghapusan data pasien dan master referensi.
          </p>
        </div>
        <div class="banner-actions">
          <button type="button" class="btn-primary-action" (click)="loadLogs()">
            ↻ Muat Ulang Log
          </button>
        </div>
      </div>

      <div class="nsi-controls-panel">
        <div class="controls-left">
          <div class="tab-pill-group">
            <button type="button" class="tab-pill active">
              🛡️ Total Log Ditampilkan ({{ logs.length }})
            </button>
          </div>
        </div>

        <div class="controls-right filters-inline">
          <div class="filter-item">
            <label>Modul:</label>
            <select [(ngModel)]="filterModule" (change)="loadLogs()" class="filter-select">
              <option value="">Semua Modul</option>
              <option value="AUTH">AUTH</option>
              <option value="COE">COE</option>
              <option value="NSI">NSI</option>
              <option value="IGD">IGD</option>
              <option value="USERS">USERS</option>
            </select>
          </div>

          <div class="filter-item">
            <label>Aksi:</label>
            <select [(ngModel)]="filterAction" (change)="loadLogs()" class="filter-select">
              <option value="">Semua Aksi</option>
              <option value="LOGIN">LOGIN</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
            </select>
          </div>

          <div class="filter-item">
            <input type="text" [(ngModel)]="search" (keyup.enter)="loadLogs()" placeholder="Cari user atau ringkasan..." class="filter-select" style="min-width:220px;" />
          </div>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="nsi-table">
            <thead>
              <tr>
                <th>Waktu (WIB)</th>
                <th>Pengguna &amp; Peran</th>
                <th>Modul</th>
                <th style="text-align:center;">Aksi</th>
                <th>Entitas</th>
                <th>Ringkasan Perubahan / Aktivitas</th>
                <th>Alamat IP</th>
              </tr>
            </thead>
            <tbody>
              @if (loading) {
                <tr>
                  <td colspan="7" style="text-align:center; padding:2rem; color:#64748b;">Memuat catatan audit log...</td>
                </tr>
              } @else if (logs.length === 0) {
                <tr>
                  <td colspan="7" style="text-align:center; padding:2rem; color:#64748b;">Belum ada catatan audit log sesuai filter.</td>
                </tr>
              } @else {
                @for (log of logs; track log.id) {
                  <tr class="hover-row">
                    <td style="white-space:nowrap; font-family:monospace; font-size:0.8rem;">
                      {{ log.timestamp | date:'dd/MM/yyyy HH:mm:ss' }}
                    </td>
                    <td>
                      <div style="font-weight:700;">{{ log.userName }}</div>
                      <div style="font-size:0.75rem; color:#64748b;">{{ log.roleName }}</div>
                    </td>
                    <td><span class="unit-badge">{{ log.module }}</span></td>
                    <td style="text-align:center;">
                      <span class="status-badge" [ngClass]="getActionBadge(log.action)">{{ log.action }}</span>
                    </td>
                    <td style="font-family:monospace; font-size:0.8rem;">{{ log.entityName }}</td>
                    <td>{{ log.summary }}</td>
                    <td style="font-family:monospace; font-size:0.76rem; color:#64748b;">{{ log.ipAddress || '-' }}</td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class AuditLogsComponent implements OnInit {
  logs: AuditLogDto[] = [];
  loading = true;
  filterModule = '';
  filterAction = '';
  search = '';

  constructor(private coeService: CoeService) {}

  ngOnInit(): void {
    this.loadLogs();
  }

  getActionBadge(action: string): string {
    switch (action) {
      case 'CREATE': return 'badge-verified';
      case 'LOGIN': return 'badge-l1';
      case 'UPDATE': return 'badge-submitted';
      case 'DELETE': return 'badge-rejected';
      default: return 'badge-draft';
    }
  }

  loadLogs(): void {
    this.loading = true;
    this.coeService.getAuditLogs({
      module: this.filterModule || undefined,
      action: this.filterAction || undefined,
      search: this.search || undefined,
      limit: 200
    }).subscribe({
      next: res => {
        this.logs = res;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }
}
