import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-shell">
      <!-- Left Panel: Enterprise Healthcare Hero -->
      <section class="hero-panel">
        <div class="hero-bg-grid"></div>
        <div class="hero-glow glow-1"></div>
        <div class="hero-glow glow-2"></div>

        <div class="hero-content">
          <div class="hero-brand">
            <div class="hero-logo">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="M6 12h3.5l1.5-5 2 10 1.5-6.5 1 2.5 1-1h1.5"/>
              </svg>
            </div>
            <div>
              <div class="hero-brand-name">AEGIS MED</div>
              <div class="hero-brand-tag">ENTERPRISE CLINICAL INTELLIGENCE</div>
            </div>
          </div>

          <div class="hero-main">
            <span class="hero-pill">
              <span class="pulse-dot"></span>
              Hospital Quality &amp; CoE Platform
            </span>
            <h2>Satu Platform Terintegrasi untuk Mutu Klinis &amp; Centre of Excellence</h2>
            <p>
              Pantau kepatuhan indikator keperawatan, waktu tanggap gawat darurat, dan performa navigasi pasien CoE secara real-time di seluruh jaringan rumah sakit.
            </p>

            <div class="feature-cards">
              <div class="feature-item">
                <div class="f-icon f-blue">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                </div>
                <div>
                  <strong>Nursing Quality (NSI) &amp; PDSA</strong>
                  <span>14 indikator mutu terstandar dengan alur validasi berjenjang</span>
                </div>
              </div>

              <div class="feature-item">
                <div class="f-icon f-cyan">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div>
                  <strong>Project Improvement IGD &amp; CAPA</strong>
                  <span>Monitoring Golden Hour klinis &amp; tindak lanjut korektif</span>
                </div>
              </div>

              <div class="feature-item">
                <div class="f-icon f-amber">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </div>
                <div>
                  <strong>Centre of Excellence (CoE)</strong>
                  <span>Patient Navigator conversion, leakage recovery &amp; case tracker</span>
                </div>
              </div>
            </div>
          </div>

          <div class="hero-footer">
            <div class="security-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span>Koneksi terenkripsi • Hak akses sesuai peran &amp; riwayat aktivitas tercatat</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Right Panel: Login Form -->
      <section class="form-panel">
        <div class="form-box">
          <div class="mobile-brand">
            <div class="hero-logo small">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.4"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M6 12h3.5l1.5-5 2 10 1.5-6.5 1 2.5 1-1h1.5"/></svg>
            </div>
            <span>AEGIS MED</span>
          </div>

          <div class="form-heading">
            <h1>Selamat Datang</h1>
            <p>Masuk menggunakan akun resmi rumah sakit Anda untuk melanjutkan.</p>
          </div>

          <form (ngSubmit)="onSubmit()" class="login-form">
            <div class="field-group">
              <label for="username">Username atau Email</label>
              <div class="input-wrap">
                <span class="input-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </span>
                <input
                  id="username"
                  name="username"
                  type="text"
                  [(ngModel)]="username"
                  placeholder="contoh: coe.navigator atau admin"
                  autocomplete="username"
                  required
                />
              </div>
            </div>

            <div class="field-group">
              <label for="password">Password</label>
              <div class="input-wrap">
                <span class="input-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </span>
                <input
                  id="password"
                  name="password"
                  [type]="showPassword ? 'text' : 'password'"
                  [(ngModel)]="password"
                  placeholder="Masukkan password Anda"
                  autocomplete="current-password"
                  required
                />
                <button
                  type="button"
                  class="eye-btn"
                  (click)="showPassword = !showPassword"
                  [attr.aria-label]="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                  [title]="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                >
                  @if (showPassword) {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  } @else {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            @if (errorMessage) {
              <div class="error-alert">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <span>{{ errorMessage }}</span>
              </div>
            }

            <button type="submit" class="btn-submit" [disabled]="loading">
              @if (loading) {
                <span class="btn-spinner"></span>
                <span>Memverifikasi Akun...</span>
              } @else {
                <span>Masuk ke Sistem</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              }
            </button>
          </form>

          <div class="form-footer">
            <p>Menu dan data rumah sakit otomatis menyesuaikan peran tugas Anda.</p>
            <span>&copy; 2026 AegisMed • Clinical Quality &amp; CoE Management</span>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      font-family: 'Inter', 'Segoe UI', -apple-system, sans-serif;
    }

    .login-shell {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      min-height: 100vh;
      background: #ffffff;
    }

    /* Left Hero Panel */
    .hero-panel {
      position: relative;
      background: linear-gradient(145deg, #091326 0%, #0f1f44 50%, #16336d 100%);
      color: #f8fafc;
      padding: 44px 52px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .hero-bg-grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(148, 163, 184, 0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148, 163, 184, 0.06) 1px, transparent 1px);
      background-size: 36px 36px;
      pointer-events: none;
    }

    .hero-glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      pointer-events: none;
    }

    .glow-1 {
      width: 340px;
      height: 340px;
      background: rgba(56, 189, 248, 0.22);
      top: -90px;
      right: -80px;
    }

    .glow-2 {
      width: 280px;
      height: 280px;
      background: rgba(37, 99, 235, 0.25);
      bottom: -80px;
      left: -60px;
    }

    .hero-content {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      max-width: 560px;
    }

    .hero-brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .hero-logo {
      width: 48px;
      height: 48px;
      border-radius: 13px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(125, 211, 252, 0.28);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 24px rgba(2, 6, 23, 0.35);
    }

    .hero-logo.small {
      width: 36px;
      height: 36px;
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      border-radius: 10px;
    }

    .hero-brand-name {
      font-size: 1.2rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #ffffff;
    }

    .hero-brand-tag {
      font-size: 0.68rem;
      letter-spacing: 0.12em;
      color: #7dd3fc;
      font-weight: 700;
      margin-top: 2px;
    }

    .hero-main {
      margin: 40px 0;
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 13px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.28);
      color: #bae6fd;
      font-size: 0.75rem;
      font-weight: 600;
      margin-bottom: 18px;
    }

    .pulse-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #38bdf8;
      box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.22);
    }

    .hero-main h2 {
      margin: 0 0 14px;
      font-size: 2rem;
      line-height: 1.22;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #ffffff;
    }

    .hero-main p {
      margin: 0 0 28px;
      font-size: 0.94rem;
      line-height: 1.6;
      color: #cbd5e1;
    }

    .feature-cards {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .feature-item {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 13px 16px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.055);
      border: 1px solid rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(8px);
    }

    .feature-item strong {
      display: block;
      font-size: 0.88rem;
      color: #f8fafc;
      margin-bottom: 2px;
    }

    .feature-item span {
      display: block;
      font-size: 0.77rem;
      color: #94a3b8;
    }

    .f-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .f-blue { background: rgba(59, 130, 246, 0.22); color: #93c5fd; }
    .f-cyan { background: rgba(6, 182, 212, 0.22); color: #67e8f9; }
    .f-amber { background: rgba(245, 158, 11, 0.22); color: #fcd34d; }

    .hero-footer {
      padding-top: 18px;
      border-top: 1px solid rgba(148, 163, 184, 0.16);
    }

    .security-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.76rem;
      color: #94a3b8;
    }

    /* Right Form Panel */
    .form-panel {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 32px;
      background: #f8fafc;
    }

    .form-box {
      width: 100%;
      max-width: 410px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      padding: 36px 34px;
      box-shadow: 0 20px 40px -18px rgba(15, 23, 42, 0.12);
    }

    .mobile-brand {
      display: none;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: 0.06em;
      color: #0f172a;
      margin-bottom: 22px;
    }

    .form-heading {
      margin-bottom: 26px;
    }

    .form-heading h1 {
      margin: 0 0 6px;
      font-size: 1.6rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }

    .form-heading p {
      margin: 0;
      font-size: 0.86rem;
      color: #64748b;
      line-height: 1.5;
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .field-group label {
      font-size: 0.8rem;
      font-weight: 700;
      color: #334155;
    }

    .input-wrap {
      display: flex;
      align-items: center;
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      padding: 0 12px;
      transition: all 0.2s ease;
    }

    .input-wrap:focus-within {
      background: #ffffff;
      border-color: #2563eb;
      box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.12);
    }

    .input-icon {
      display: flex;
      align-items: center;
      color: #94a3b8;
      margin-right: 10px;
      flex-shrink: 0;
    }

    .input-wrap:focus-within .input-icon {
      color: #2563eb;
    }

    .input-wrap input {
      flex: 1;
      border: none;
      background: transparent;
      padding: 12px 0;
      font-size: 0.9rem;
      color: #0f172a;
      outline: none;
      min-width: 0;
    }

    .input-wrap input::placeholder {
      color: #94a3b8;
    }

    .eye-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: none;
      color: #64748b;
      padding: 4px;
      margin-left: 6px;
      border-radius: 6px;
      cursor: pointer;
      transition: color 0.15s, background 0.15s;
    }

    .eye-btn:hover {
      color: #1e293b;
      background: #e2e8f0;
    }

    .error-alert {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 11px 13px;
      border-radius: 10px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .btn-submit {
      margin-top: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      padding: 13px 18px;
      border: none;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: #ffffff;
      font-size: 0.92rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 10px 20px -8px rgba(37, 99, 235, 0.55);
      transition: transform 0.15s, box-shadow 0.2s, opacity 0.2s;
    }

    .btn-submit:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 14px 24px -8px rgba(37, 99, 235, 0.65);
    }

    .btn-submit:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }

    .btn-spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .form-footer {
      margin-top: 26px;
      padding-top: 16px;
      border-top: 1px solid #f1f5f9;
      text-align: center;
    }

    .form-footer p {
      margin: 0 0 6px;
      font-size: 0.76rem;
      color: #64748b;
    }

    .form-footer span {
      font-size: 0.72rem;
      color: #94a3b8;
    }

    @media (max-width: 920px) {
      .login-shell {
        grid-template-columns: 1fr;
      }
      .hero-panel {
        display: none;
      }
      .mobile-brand {
        display: flex;
      }
      .form-panel {
        background: linear-gradient(145deg, #091326 0%, #16336d 100%);
      }
    }
  `]
})
export class LoginComponent implements OnInit {
  username = '';
  password = '';
  showPassword = false;
  loading = false;
  errorMessage = '';

  constructor(private authService: AuthService, private router: Router) {}

  ngOnInit(): void {
    if (this.authService.isLoggedIn) {
      this.router.navigate([this.authService.getDefaultRoute()]);
    }
  }

  onSubmit(): void {
    if (!this.username.trim() || !this.password) {
      this.errorMessage = 'Username dan password wajib diisi.';
      return;
    }
    this.loading = true;
    this.errorMessage = '';

    this.authService.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate([this.authService.getDefaultRoute()]);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Gagal login. Periksa username dan password Anda.';
      }
    });
  }
}
