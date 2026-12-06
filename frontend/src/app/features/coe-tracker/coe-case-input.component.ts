import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CoeService, CoeCenterDto } from '../../core/services/coe.service';
import { AuthService, UserProfile } from '../../core/services/auth.service';
import { UserManagementService, HospitalSiteDto } from '../../core/services/user-management.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-coe-case-input',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrls: ['../nsi-indicators/nsi-audit-input.component.css'],
  styles: [`
    .single-col-span { grid-column: 1 / -1; }
    .btn-save-next {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 11px 18px; border-radius: 10px;
      border: 1px solid #0284c7; background: rgba(2, 132, 199, 0.08);
      color: #0284c7; font-size: 0.9rem; font-weight: 700; cursor: pointer;
      transition: all 0.2s;
    }
    .btn-save-next:hover:not(:disabled) { background: rgba(2, 132, 199, 0.16); }
    .right-buttons { display: flex; gap: 10px; flex-wrap: wrap; }
    .audit-meta-note {
      margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--border-color, #e2e8f0);
      font-size: 0.75rem; color: var(--text-muted, #94a3b8); line-height: 1.45;
    }
  `],
  template: `
    <div class="dashboard-container">
      @if (loading) {
        <div class="loading-state">
          <div class="spinner"></div>
          <p>Memuat formulir Patient Navigator Case Tracker...</p>
        </div>
      } @else {
        <div class="form-page-layout">

          <!-- Top Navigation & Breadcrumb (Identical to NSI & UGD Dedicated Input Page) -->
          <div class="form-header-bar">
            <a routerLink="/coe/tracker" class="btn-back">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg>
              <span>Kembali ke Daftar Patient Tracker</span>
            </a>

            <div class="form-badges">
              <span class="cat-chip">Centre of Excellence (CoE)</span>
              @if (isEditMode && existingCaseCode) {
                <span class="target-chip">Case ID: {{ existingCaseCode }}</span>
                <span class="edit-badge">Mode Edit Kasus</span>
              } @else {
                <span class="target-chip">Episode Navigasi Baru</span>
              }
            </div>
          </div>

          <!-- Two-Column Dedicated Page Layout (Left: Stepped Form Cards, Right: Sticky Live Summary) -->
          <div class="form-grid-container">

            <!-- LEFT COLUMN -->
            <div class="form-main-column">

              <!-- Card 1: Identitas Rumah Sakit & Pasien -->
              <div class="form-card">
                <div class="form-card-header">
                  <span class="card-step-badge">1</span>
                  <div>
                    <h3 class="card-title">Identitas Rumah Sakit &amp; Pasien</h3>
                    <p class="card-sub">Lengkapi rumah sakit, tanggal identifikasi, nomor rekam medis, tanggal lahir, diagnosa, dan DPJP.</p>
                  </div>
                </div>

                <div class="form-fields-grid">
                  <div class="form-group">
                    <label class="form-label">Rumah Sakit <span class="required">*</span></label>
                    @if (authService.isCorporate || authService.isAdmin) {
                      <select [(ngModel)]="form.hospitalSiteId" class="form-input">
                        @for (s of sites; track s.id) {
                          <option [value]="s.id">{{ s.name }} ({{ s.code }})</option>
                        }
                      </select>
                    } @else {
                      <input type="text" [value]="currentUser?.hospitalSiteName || ''" class="form-input" disabled />
                    }
                  </div>

                  <div class="form-group">
                    <label class="form-label">Tanggal Teridentifikasi (Date Identified) <span class="required">*</span></label>
                    <input type="date" [(ngModel)]="form.dateIdentified" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Nomor Rekam Medis (Medical Record) <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="form.medicalRecord" placeholder="Contoh: RM-2026001" class="form-input font-mono font-bold" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Nama Pasien (Patient Name) <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="form.patientName" placeholder="Masukkan nama lengkap pasien" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Tanggal Lahir (DOB)</label>
                    <input type="date" [(ngModel)]="form.dateOfBirth" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Usia Pasien (Otomatis dari DOB)</label>
                    <input type="text" [value]="computedAge !== null ? computedAge + ' Tahun' : 'Otomatis terisi saat DOB dipilih'" class="form-input" disabled />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Diagnosa Medis (Diagnosis)</label>
                    <input type="text" [(ngModel)]="form.diagnosis" placeholder="Contoh: CAD 3VD / Ca Mammae / HNP Lumbal" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Nama Dokter DPJP (Doctor's Name)</label>
                    <input type="text" [(ngModel)]="form.doctorName" placeholder="Contoh: dr. Andi Pratama, Sp.JP" class="form-input" />
                  </div>

                  <div class="form-group single-col-span">
                    <label class="form-label">Nama Patient Navigator</label>
                    <input type="text" [(ngModel)]="form.patientNavigator" placeholder="Nama perawat / petugas Patient Navigator yang mendampingi" class="form-input" />
                  </div>
                </div>
              </div>

              <!-- Card 2: Klasifikasi Layanan CoE, Opportunity & Asal Rujukan -->
              <div class="form-card">
                <div class="form-card-header">
                  <span class="card-step-badge">2</span>
                  <div>
                    <h3 class="card-title">Klasifikasi Layanan CoE, Peluang &amp; Asal Rujukan</h3>
                    <p class="card-sub">Pilih layanan unggulan CoE, satu dari sembilan kategori peluang navigasi pasien, serta sumber rujukan.</p>
                  </div>
                </div>

                <div class="form-fields-grid">
                  <div class="form-group">
                    <label class="form-label">Centre of Excellence (CoE) <span class="required">*</span></label>
                    <select [(ngModel)]="form.coeCenterId" class="form-input">
                      @for (c of centers; track c.id) {
                        <option [value]="c.id">{{ c.name }} ({{ c.code }})</option>
                      }
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label">Opportunity Type (9 Standar Metrik) <span class="required">*</span></label>
                    <select [(ngModel)]="form.opportunityType" class="form-input">
                      @for (o of coeService.opportunityTypes; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label">Service / Department</label>
                    <input type="text" [(ngModel)]="form.serviceDepartment" list="coeDeptSuggestions" placeholder="Pilih atau ketik bebas (mis: Surgery, OPD)" class="form-input" />
                    <datalist id="coeDeptSuggestions">
                      @for (d of coeService.serviceDepartments; track d) {
                        <option [value]="d"></option>
                      }
                    </datalist>
                  </div>

                  <div class="form-group">
                    <label class="form-label">Referral Source (Asal Rujukan)</label>
                    <select [(ngModel)]="form.referralSource" class="form-input">
                      @for (r of coeService.referralSources; track r) {
                        <option [value]="r">{{ r }}</option>
                      }
                    </select>
                  </div>

                  @if (form.referralSource === 'Internal') {
                    <div class="form-group single-col-span">
                      <label class="form-label">Rumah Sakit Asal Rujukan (Internal Mayapada Group)</label>
                      <select [(ngModel)]="form.referralSiteId" class="form-input">
                        <option value="">-- Pilih Unit RS Mayapada --</option>
                        @for (s of sites; track s.id) {
                          <option [value]="s.id">{{ s.name }} ({{ s.code }})</option>
                        }
                      </select>
                    </div>
                  }

                  @if (form.referralSource === 'External') {
                    <div class="form-group single-col-span">
                      <label class="form-label">Nama Rumah Sakit / Klinik Luar (External Referral)</label>
                      <input type="text" [(ngModel)]="form.referralExternalName" placeholder="Ketik nama RS / Klinik / Dokter perujuk eksternal" class="form-input" />
                    </div>
                  }
                </div>
              </div>

              <!-- Card 3: Progres Follow-Up, Outcome & Penutupan Kasus -->
              <div class="form-card">
                <div class="form-card-header">
                  <span class="card-step-badge">3</span>
                  <div>
                    <h3 class="card-title">Progres Tindak Lanjut, Outcome &amp; Penutupan Kasus</h3>
                    <p class="card-sub">Perbarui tanggal kontak terakhir, status janji temu, outcome utama, jadwal follow-up berikutnya, dan alasan penutupan.</p>
                  </div>
                </div>

                <div class="form-fields-grid">
                  <div class="form-group">
                    <label class="form-label">Last Contact Date (Kontak Terakhir)</label>
                    <input type="date" [(ngModel)]="form.lastContactDate" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Next Follow-up Date (Jadwal Kontak Berikutnya)</label>
                    <input type="date" [(ngModel)]="form.nextFollowUpDate" class="form-input" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">Appointment Status</label>
                    <select [(ngModel)]="form.appointmentStatus" class="form-input">
                      @for (a of coeService.appointmentStatuses; track a) {
                        <option [value]="a">{{ a }}</option>
                      }
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label">Outcome (4 Status Utama)</label>
                    <select [(ngModel)]="form.outcome" class="form-input">
                      @for (oc of coeService.outcomes; track oc) {
                        <option [value]="oc">{{ oc }}</option>
                      }
                    </select>
                  </div>

                  <div class="form-group" [class.single-col-span]="form.caseStatus !== 'Closed'">
                    <label class="form-label">Case Status</label>
                    <select [(ngModel)]="form.caseStatus" (ngModelChange)="onCaseStatusChange($event)" class="form-input">
                      @for (st of coeService.caseStatuses; track st) {
                        <option [value]="st">{{ st }}</option>
                      }
                    </select>
                  </div>

                  @if (form.caseStatus === 'Closed') {
                    <div class="form-group">
                      <label class="form-label">Date Closed (Tanggal Ditutup)</label>
                      <input type="date" [(ngModel)]="form.dateClosed" class="form-input" />
                    </div>

                    <div class="form-group single-col-span">
                      <label class="form-label">Closure Reason (Alasan Penutupan Kasus)</label>
                      <select [(ngModel)]="form.closureReason" class="form-input">
                        <option value="">-- Pilih Alasan Penutupan --</option>
                        @for (cr of coeService.closureReasons; track cr) {
                          <option [value]="cr">{{ cr }}</option>
                        }
                      </select>
                    </div>
                  }

                  <div class="form-group single-col-span">
                    <label class="form-label">Catatan Tindak Lanjut &amp; Keterangan Klinis (Notes)</label>
                    <textarea rows="3" [(ngModel)]="form.notes" placeholder="Tuliskan hasil komunikasi terakhir dengan pasien/keluarga, rencana tindakan, atau kendala..." class="form-textarea"></textarea>
                  </div>
                </div>
              </div>

              <!-- Bottom Action Bar -->
              <div class="form-bottom-bar">
                <a routerLink="/coe/tracker" class="btn-cancel">Batal</a>

                <div class="right-buttons">
                  @if (!isEditMode) {
                    <button type="button" class="btn-save-next" [disabled]="submitting" (click)="saveCase(true)">
                      <span>+ Simpan &amp; Input Pasien Berikutnya</span>
                    </button>
                  }
                  <button type="button" class="btn-submit" [disabled]="submitting" (click)="saveCase(false)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    <span>{{ submitting ? 'Menyimpan...' : (isEditMode ? 'Simpan Perubahan Kasus' : 'Simpan Kasus Patient Tracker ➔') }}</span>
                  </button>
                </div>
              </div>

            </div>

            <!-- RIGHT COLUMN: Sticky Live Summary Card (Identical Pattern to NSI Audit Input) -->
            <div class="form-side-column">
              <div class="sticky-side-card">
                <h4 class="side-card-title">RINGKASAN EPISODE NAVIGASI</h4>
                <div class="side-indicator-name">{{ selectedCoeName }}</div>
                <div class="side-indicator-code">Kategori: {{ form.opportunityType }}</div>

                <div class="live-rate-box" [class.success]="isPositiveEvaluation" [class.warning]="!isPositiveEvaluation">
                  <span class="live-rate-num" style="font-size:1.45rem;">{{ form.outcome | uppercase }}</span>
                  <span class="live-rate-label">OUTCOME SAAT INI</span>
                </div>

                <div class="live-stats-list">
                  <div class="live-stat-item">
                    <span class="stat-label">Pasien &amp; No. RM</span>
                    <span class="stat-val font-bold">{{ form.patientName || '-' }} ({{ form.medicalRecord || '-' }})</span>
                  </div>

                  <div class="live-stat-item">
                    <span class="stat-label">Usia Pasien</span>
                    <span class="stat-val">{{ computedAge !== null ? computedAge + ' Tahun' : '-' }}</span>
                  </div>

                  <div class="live-stat-item">
                    <span class="stat-label">Appointment Status</span>
                    <span class="stat-val font-bold">{{ form.appointmentStatus }}</span>
                  </div>

                  <div class="live-stat-item">
                    <span class="stat-label">Case Status</span>
                    <span class="stat-val font-bold" [class.text-green]="form.caseStatus === 'Closed'">{{ form.caseStatus }}</span>
                  </div>

                  <div class="live-stat-item">
                    <span class="stat-label">Next Follow-up</span>
                    <span class="stat-val font-mono">{{ form.nextFollowUpDate || '-' }}</span>
                  </div>
                </div>

                <div class="status-alert-box" [class.alert-success]="isPositiveEvaluation" [class.alert-warning]="!isPositiveEvaluation">
                  @if (form.outcome === 'Pending') {
                    <div class="alert-icon">⏳</div>
                    <div class="alert-text">
                      <strong>Masih Menunggu Keputusan</strong>
                      <p>Kasus dengan Outcome = Pending belum dimasukkan ke pembagi Conversion Rate sampai hasil akhir ditetapkan.</p>
                    </div>
                  } @else if (isPositiveEvaluation) {
                    <div class="alert-icon">✓</div>
                    <div class="alert-text">
                      <strong>Terhitung sebagai Successful Outcome</strong>
                      <p>Kasus ini berkontribusi positif pada capaian performa Dashboard CoE.</p>
                    </div>
                  } @else {
                    <div class="alert-icon">ℹ️</div>
                    <div class="alert-text">
                      <strong>Tidak Terkonversi</strong>
                      <p>Pastikan alasan kendala atau rujukan tercatat lengkap pada kolom Notes / Closure Reason.</p>
                    </div>
                  }
                </div>

                <div class="auditor-box">
                  <div class="auditor-icon">👤</div>
                  <div class="auditor-info">
                    <span class="auditor-label">Petugas Penginput / Editor:</span>
                    @if (isEditMode && existingCreatedByName) {
                      <strong class="auditor-name">{{ existingCreatedByName }}</strong>
                      <span class="auditor-role">Patient Navigator / CoE Staff</span>
                    } @else {
                      <strong class="auditor-name">{{ currentUser?.fullName || 'Pengguna' }}</strong>
                      <span class="auditor-role">{{ currentUser?.roleDisplayName || 'Staff CoE' }}</span>
                    }
                  </div>
                </div>

                @if (isEditMode && lastAuditInfo) {
                  <div class="audit-meta-note">
                    {{ lastAuditInfo }}
                  </div>
                }
              </div>
            </div>

          </div>
        </div>
      }
    </div>
  `
})
export class CoeCaseInputComponent implements OnInit {
  isEditMode = false;
  caseId: string | null = null;
  existingCaseCode = '';
  lastAuditInfo = '';
  existingCreatedByName = '';  // nama navigator yang benar-benar menginput kasus

  loading = true;
  submitting = false;

  currentUser: UserProfile | null = null;
  centers: CoeCenterDto[] = [];
  sites: HospitalSiteDto[] = [];

  form: any = {};

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    public coeService: CoeService,
    public authService: AuthService,
    private userService: UserManagementService,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.currentUser = this.authService.currentUser;
    this.authService.currentUser$.subscribe(u => this.currentUser = u);

    this.initDefaultForm();

    this.userService.getSites().subscribe({
      next: res => {
        this.sites = res;
        if (!this.form.hospitalSiteId && res.length > 0) {
          this.form.hospitalSiteId = this.currentUser?.hospitalSiteId || res[0].id;
        }
      },
      error: () => {}
    });

    this.coeService.getCenters(false).subscribe({
      next: res => {
        this.centers = res;
        if (!this.form.coeCenterId && res.length > 0) {
          this.form.coeCenterId = res[0].id;
        }
        const id = this.route.snapshot.paramMap.get('caseId');
        if (id) {
          this.isEditMode = true;
          this.caseId = id;
          this.loadExistingCase(id);
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  private todayStr(): string {
    return new Date().toISOString().substring(0, 10);
  }

  initDefaultForm(): void {
    const u = this.authService.currentUser;
    this.form = {
      hospitalSiteId: u?.hospitalSiteId || '',
      dateIdentified: this.todayStr(),
      patientName: '',
      medicalRecord: '',
      dateOfBirth: '',
      diagnosis: '',
      doctorName: u?.roleName === 'CoeDoctor' ? (u.fullName || '') : '',
      coeCenterId: this.centers[0]?.id || '',
      patientNavigator: u?.roleName === 'CoeNavigator' ? (u.fullName || '') : '',
      referralSource: 'Internal',
      referralSiteId: u?.hospitalSiteId || '',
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
  }

  loadExistingCase(id: string): void {
    this.loading = true;
    this.coeService.getCaseById(id).subscribe({
      next: c => {
        this.existingCaseCode = c.caseCode;
        this.form = {
          hospitalSiteId: c.hospitalSiteId,
          dateIdentified: c.dateIdentified ? c.dateIdentified.substring(0, 10) : this.todayStr(),
          patientName: c.patientName,
          medicalRecord: c.medicalRecord,
          dateOfBirth: c.dateOfBirth ? c.dateOfBirth.substring(0, 10) : '',
          diagnosis: c.diagnosis || '',
          doctorName: c.doctorName || '',
          coeCenterId: c.coeCenterId,
          patientNavigator: c.patientNavigator || '',
          referralSource: c.referralSource || 'Internal',
          referralSiteId: c.referralSiteId || '',
          referralExternalName: c.referralExternalName || '',
          opportunityType: c.opportunityType,
          serviceDepartment: c.serviceDepartment || '',
          lastContactDate: c.lastContactDate ? c.lastContactDate.substring(0, 10) : '',
          appointmentStatus: c.appointmentStatus,
          outcome: c.outcome,
          caseStatus: c.caseStatus,
          closureReason: c.closureReason || '',
          nextFollowUpDate: c.nextFollowUpDate ? c.nextFollowUpDate.substring(0, 10) : '',
          dateClosed: c.dateClosed ? c.dateClosed.substring(0, 10) : '',
          notes: c.notes || ''
        };
        this.lastAuditInfo = c.updatedByName
          ? `Terakhir diperbarui oleh ${c.updatedByName}`
          : `Diinput pertama kali oleh ${c.createdByName}`;
        this.existingCreatedByName = c.updatedByName || c.createdByName || '';
        this.loading = false;
      },
      error: err => {
        this.loading = false;
        this.notify.error(err.error?.message || 'Data kasus tidak ditemukan.');
        this.router.navigate(['/coe/tracker']);
      }
    });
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

  get selectedCoeName(): string {
    return this.centers.find(c => c.id === this.form.coeCenterId)?.name || 'Centre of Excellence';
  }

  get isPositiveEvaluation(): boolean {
    return this.form.outcome === 'Converted' || this.form.outcome === 'Recovered';
  }

  onCaseStatusChange(status: string): void {
    if (status === 'Closed' && !this.form.dateClosed) {
      this.form.dateClosed = this.todayStr();
    }
  }

  saveCase(continueInput: boolean): void {
    if (!this.form.patientName?.trim() || !this.form.medicalRecord?.trim() || !this.form.coeCenterId) {
      this.notify.warning('Nama Pasien, Nomor Rekam Medis, dan Layanan CoE wajib diisi.');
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

    this.submitting = true;
    const req$ = this.isEditMode && this.caseId
      ? this.coeService.updateCase(this.caseId, payload)
      : this.coeService.createCase(payload);

    req$.subscribe({
      next: () => {
        this.submitting = false;
        if (continueInput && !this.isEditMode) {
          this.notify.success(`Kasus RM "${payload.medicalRecord}" tersimpan. Silakan lanjut input pasien berikutnya.`);
          const keepSite = this.form.hospitalSiteId;
          const keepCoe = this.form.coeCenterId;
          const keepNav = this.form.patientNavigator;
          this.initDefaultForm();
          this.form.hospitalSiteId = keepSite;
          this.form.coeCenterId = keepCoe;
          this.form.patientNavigator = keepNav;
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          this.notify.success(this.isEditMode ? 'Perubahan kasus berhasil disimpan.' : 'Kasus baru berhasil disimpan.');
          this.router.navigate(['/coe/tracker']);
        }
      },
      error: err => {
        this.submitting = false;
        this.notify.error(err.error?.message || 'Gagal menyimpan data kasus.');
      }
    });
  }
}
