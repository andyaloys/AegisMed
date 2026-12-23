import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CoeCenterDto {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  caseCount?: number;
}

export interface CoePatientCaseDto {
  id: string;
  caseCode: string;
  parentCaseId?: string;
  isFollowUpRecord: boolean;
  hospitalSiteId: string;
  hospitalSiteName: string;
  hospitalSiteCode: string;
  dateIdentified: string;
  patientName: string;
  medicalRecord: string;
  dateOfBirth?: string;
  age?: number;
  diagnosis: string;
  doctorName: string;
  coeCenterId: string;
  coeCenterName: string;
  coeCenterCode: string;
  patientNavigator: string;
  referralSource: string;
  referralSiteId?: string;
  referralSiteName?: string;
  referralExternalName?: string;
  referralDisplay: string;
  opportunityType: string;
  serviceDepartment: string;
  lastContactDate?: string;
  appointmentStatus: string;
  outcome: string;
  caseStatus: string;
  closureReason?: string;
  nextFollowUpDate?: string;
  isFollowUpOverdue: boolean;
  dateClosed?: string;
  notes: string;
  createdByName: string;
  createdDate: string;
  updatedByName?: string;
  updatedDate?: string;
  // Follow-up sub-record
  nextFollowUp?: CoeFollowUpSummaryDto;
  totalFollowUps: number;
}

export interface CoeFollowUpSummaryDto {
  id: string;
  scheduledDate: string;
  appointmentStatus: string;
  notes: string;
  isOverdue: boolean;
}

export interface CoeOpportunityRow {
  opportunityType: string;
  totalCases: number;
  successfulOutcomes: number;
  eligibleDecided: number;
  successRate: number;
  openCases: number;
}

export interface CoeDashboardDto {
  summary: {
    totalCases: number;
    conversionRate: number;
    conversionSuccess: number;
    conversionDecided: number;
    leakageRecoveries: number;
    recoveryRate: number;
    openPendingCases: number;
    overdueFollowUps: number;
  };
  performanceByOpportunityType: CoeOpportunityRow[];
  outcomeSnapshot: {
    converted: number;
    recovered: number;
    notConverted: number;
    pending: number;
    appointmentsAttended: number;
    appointmentsNoShow: number;
  };
  coeBreakdown: {
    coeCenterId: string;
    coeName: string;
    coeCode: string;
    totalCases: number;
    converted: number;
    recovered: number;
    notConverted: number;
    pending: number;
    openCases: number;
    conversionSuccess: number;
    conversionDecided: number;
    conversionRate: number;
  }[];
  siteBreakdown: {
    siteId: string;
    siteName: string;
    siteCode: string;
    totalCases: number;
    converted: number;
    recovered: number;
    notConverted: number;
    pending: number;
    openCases: number;
    conversionSuccess: number;
    conversionDecided: number;
    conversionRate: number;
  }[];
  navigators: string[];
}

export interface AuditLogDto {
  id: string;
  userId?: string;
  userName: string;
  roleName: string;
  hospitalSiteId?: string;
  module: string;
  action: string;
  entityName: string;
  entityId: string;
  summary: string;
  ipAddress: string;
  timestamp: string;
}

// Drill-down angka Dashboard CoE → Patient Tracker. Aturan harus sama dengan perhitungan di CoeController.GetDashboard.
const CONVERSION_TYPES = [
  'Surgery Conversion',
  'Inpatient Admission Conversion',
  'OPD Follow-Up Conversion',
  'Specialist Referral Conversion',
  'Radiology & Laboratory Conversion'
];
const RECOVERY_TYPES = ['Surgery Leakage Recovery', 'Patient Leakage Recovery'];

export const COE_DRILLS = {
  'all': {
    label: 'Semua episode navigasi',
    match: (_: CoePatientCaseDto) => true
  },
  'success': {
    label: 'Berhasil (Converted + Recovered, semua tipe)',
    match: (c: CoePatientCaseDto) => c.outcome === 'Converted' || c.outcome === 'Recovered'
  },
  'converted': {
    label: 'Converted (semua tipe)',
    match: (c: CoePatientCaseDto) => c.outcome === 'Converted'
  },
  'recovered': {
    label: 'Recovered (semua tipe)',
    match: (c: CoePatientCaseDto) => c.outcome === 'Recovered'
  },
  'not-converted': {
    label: 'Tidak Converted (semua tipe)',
    match: (c: CoePatientCaseDto) => c.outcome === 'Not Converted'
  },
  'waiting': {
    label: 'Menunggu Hasil (Outcome Pending)',
    match: (c: CoePatientCaseDto) => c.outcome === 'Pending'
  },
  'attended': {
    label: 'Appointment Attended (hadir)',
    match: (c: CoePatientCaseDto) => c.appointmentStatus === 'Attended'
  },
  'no-show': {
    label: 'Appointment No-show (tidak hadir)',
    match: (c: CoePatientCaseDto) => c.appointmentStatus === 'No-show'
  },
  'closed': {
    label: 'Kasus Closed',
    match: (c: CoePatientCaseDto) => c.caseStatus === 'Closed'
  },
  'decided': {
    label: 'Sudah ada hasil (di luar Pending)',
    match: (c: CoePatientCaseDto) => c.outcome !== 'Pending'
  },
  'attendance-decided': {
    label: 'Janji temu sudah ada hasil (Attended / No-show / Cancelled)',
    match: (c: CoePatientCaseDto) => ['Attended', 'No-show', 'Cancelled'].includes(c.appointmentStatus)
  },
  'active': {
    label: 'Masih berjalan (status Open / Pending)',
    match: (c: CoePatientCaseDto) => c.caseStatus === 'Open' || c.caseStatus === 'Pending'
  },
  'overdue': {
    label: 'Follow-up Overdue',
    match: (c: CoePatientCaseDto) => c.isFollowUpOverdue
  },
  'conv-success': {
    label: 'Converted (5 tipe konversi)',
    match: (c: CoePatientCaseDto) => CONVERSION_TYPES.includes(c.opportunityType) && c.outcome === 'Converted'
  },
  'conv-decided': {
    label: 'Decided Cases (5 tipe konversi, di luar Pending)',
    match: (c: CoePatientCaseDto) => CONVERSION_TYPES.includes(c.opportunityType) && c.outcome !== 'Pending'
  },
  'conv-failed': {
    label: 'Sudah ada hasil selain Converted (5 tipe konversi)',
    match: (c: CoePatientCaseDto) =>
      CONVERSION_TYPES.includes(c.opportunityType) && c.outcome !== 'Pending' && c.outcome !== 'Converted'
  },
  'rec-success': {
    label: 'Recovered (tipe Leakage Recovery)',
    match: (c: CoePatientCaseDto) => RECOVERY_TYPES.includes(c.opportunityType) && c.outcome === 'Recovered'
  },
  'rec-decided': {
    label: 'Decided Cases (tipe Leakage Recovery, di luar Pending)',
    match: (c: CoePatientCaseDto) => RECOVERY_TYPES.includes(c.opportunityType) && c.outcome !== 'Pending'
  }
};

export type CoeDrillKey = keyof typeof COE_DRILLS;

@Injectable({
  providedIn: 'root'
})
export class CoeService {
  // Reference dropdowns matching Excel Patient Navigator Tracking Tool
  readonly opportunityTypes = [
    'Surgery Conversion',
    'Surgery Leakage Recovery',
    'Inpatient Admission Conversion',
    'OPD Follow-Up Conversion',
    'Specialist Referral Conversion',
    'Radiology & Laboratory Conversion',
    'Patient Leakage Recovery',
    'Appointment Attendance',
    'Pending Patient Closure'
  ];

  readonly appointmentStatuses = ['Pending', 'Scheduled', 'Attended', 'No-show', 'Cancelled'];
  readonly outcomes = ['Pending', 'Converted', 'Recovered', 'Not Converted'];
  readonly caseStatuses = ['Open', 'Pending', 'Closed'];
  readonly referralSources = ['Internal', 'External', 'Self-referral', 'Other'];
  readonly serviceDepartments = ['Surgery', 'Inpatient', 'OPD', 'Specialist Clinic', 'Radiology', 'Laboratory', 'Emergency', 'Other'];
  readonly closureReasons = [
    'Service completed',
    'Patient declined',
    'Unable to contact',
    'Referred elsewhere',
    'Duplicate / entered in error',
    'Other'
  ];

  constructor(private http: HttpClient) {}

  /** Format a Date in browser local timezone as YYYY-MM-DD (avoids UTC day-shift before 07:00 WIB). */
  formatLocalDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** Default CoE reporting window: 1st of current month through today (local time). */
  getCurrentMonthDateRange(): { startDate: string; endDate: string } {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      startDate: this.formatLocalDate(firstDay),
      endDate: this.formatLocalDate(now)
    };
  }

  /** Human-readable Indonesian date range label for UI & PDF headers. */
  formatPeriodLabel(startDate?: string, endDate?: string): string {
    const fmt = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      if (!y || !m || !d) return iso;
      return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    };
    if (startDate && endDate) return `${fmt(startDate)} – ${fmt(endDate)}`;
    if (startDate) return `Mulai ${fmt(startDate)}`;
    if (endDate) return `s/d ${fmt(endDate)}`;
    return 'Semua Periode';
  }

  private getApiUrl(endpoint: string): string {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseUrl = isLocal ? 'http://localhost:5000/api' : '/api';
    return `${baseUrl}/${endpoint}`;
  }

  // Master CoE Centers
  getCenters(includeInactive = false): Observable<CoeCenterDto[]> {
    return this.http.get<CoeCenterDto[]>(this.getApiUrl(`coe/centers?includeInactive=${includeInactive}`));
  }

  createCenter(payload: Partial<CoeCenterDto>): Observable<any> {
    return this.http.post(this.getApiUrl('coe/centers'), payload);
  }

  updateCenter(id: string, payload: Partial<CoeCenterDto>): Observable<any> {
    return this.http.put(this.getApiUrl(`coe/centers/${id}`), payload);
  }

  deleteCenter(id: string): Observable<any> {
    return this.http.delete(this.getApiUrl(`coe/centers/${id}`));
  }

  // Patient Tracker Cases
  getCases(filters: {
    siteId?: string;
    coeCenterId?: string;
    opportunityType?: string;
    caseStatus?: string;
    outcome?: string;
    navigator?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  } = {}): Observable<CoePatientCaseDto[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params = params.set(k, v);
    });
    return this.http.get<CoePatientCaseDto[]>(this.getApiUrl('coe/cases'), { params });
  }

  getCaseById(id: string): Observable<CoePatientCaseDto> {
    return this.http.get<CoePatientCaseDto>(this.getApiUrl(`coe/cases/${id}`));
  }

  createCase(payload: any): Observable<any> {
    return this.http.post(this.getApiUrl('coe/cases'), payload);
  }

  updateCase(id: string, payload: any): Observable<any> {
    return this.http.put(this.getApiUrl(`coe/cases/${id}`), payload);
  }

  deleteCase(id: string): Observable<any> {
    return this.http.delete(this.getApiUrl(`coe/cases/${id}`));
  }

  // Follow-up sub-records (self-referencing CoePatientCases)
  getFollowUps(caseId: string): Observable<any[]> {
    return this.http.get<any[]>(this.getApiUrl(`coe/cases/${caseId}/followups`));
  }

  createFollowUp(caseId: string, payload: { scheduledDate: string; notes?: string }): Observable<any> {
    return this.http.post(this.getApiUrl(`coe/cases/${caseId}/followups`), payload);
  }

  confirmFollowUp(followUpId: string, payload: { status: 'Attended' | 'No-show'; notes?: string }): Observable<any> {
    return this.http.put(this.getApiUrl(`coe/followups/${followUpId}/confirm`), payload);
  }

  // Dashboard CoE
  getDashboard(filters: {
    siteId?: string;
    coeCenterId?: string;
    navigator?: string;
    startDate?: string;
    endDate?: string;
  } = {}): Observable<CoeDashboardDto> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params = params.set(k, v);
    });
    return this.http.get<CoeDashboardDto>(this.getApiUrl('coe/dashboard'), { params });
  }

  // Audit Logs (Admin)
  getAuditLogs(filters: { module?: string; action?: string; search?: string; limit?: number } = {}): Observable<AuditLogDto[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<AuditLogDto[]>(this.getApiUrl('auditlogs'), { params });
  }
}
