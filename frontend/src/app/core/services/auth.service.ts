import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  username: string;
  roleName: string;
  roleDisplayName: string;
  roleScope: string;
  roleLevel: number;
  moduleGroup: 'QUALITY' | 'COE' | 'ALL' | string;
  permissionsJson: string;
  hospitalSiteId: string;
  hospitalSiteName: string;
  hospitalSiteCode: string;
  hospitalUnitId?: string;
  hospitalUnitName?: string;
  hospitalUnitCode?: string;
}

export interface LoginResponse {
  token: string;
  user: UserProfile;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'aegismed_jwt_token';
  private readonly USER_KEY = 'aegismed_user_profile';

  private currentUserSubject = new BehaviorSubject<UserProfile | null>(this.getStoredUser());
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {}

  private getApiUrl(endpoint: string): string {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseUrl = isLocal ? 'http://localhost:5000/api' : '/api';
    return `${baseUrl}/${endpoint}`;
  }

  private getStoredUser(): UserProfile | null {
    try {
      const token = localStorage.getItem(this.TOKEN_KEY);
      const data = localStorage.getItem(this.USER_KEY);
      if (!token || !data) return null;
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  get currentUser(): UserProfile | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return !!this.currentUserSubject.value && !!this.getToken();
  }

  get isAdmin(): boolean {
    return this.currentUser?.roleName === 'Admin';
  }

  get isCorporate(): boolean {
    return this.currentUser?.roleScope === 'Corporate' || this.isAdmin;
  }

  get moduleGroup(): string {
    return (this.currentUser?.moduleGroup || 'QUALITY').toUpperCase();
  }

  get canAccessQuality(): boolean {
    return this.isAdmin || this.moduleGroup === 'ALL' || this.moduleGroup === 'QUALITY';
  }

  get canAccessCoe(): boolean {
    return this.isAdmin || this.moduleGroup === 'ALL' || this.moduleGroup === 'COE';
  }

  get canManageCoeCenters(): boolean {
    return this.isAdmin || this.currentUser?.roleName === 'CoeHeadGroup';
  }

  get isNQCorp(): boolean {
    return this.currentUser?.roleName === 'NQCorp';
  }

  get isKadeptNQ(): boolean {
    return this.currentUser?.roleName === 'KadeptNQ';
  }

  get isKanit(): boolean {
    return this.currentUser?.roleName === 'Kanit';
  }

  get isPSQO(): boolean {
    return this.currentUser?.roleName === 'PSQO';
  }

  get canApprove(): boolean {
    const r = this.currentUser?.roleName;
    return r === 'Admin' || r === 'KadeptNQ' || r === 'Kanit' || r === 'PSQO' || r === 'NQCorp';
  }

  get canInputAudit(): boolean {
    const r = this.currentUser?.roleName;
    return r === 'Admin' || r === 'PSQO' || r === 'Kanit' || r === 'KadeptNQ';
  }

  getDefaultRoute(): string {
    if (!this.isLoggedIn) return '/login';
    if (this.isAdmin) return '/overview';
    if (this.canAccessCoe && !this.canAccessQuality) return '/coe/dashboard';
    return '/nsi-dashboard';
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.getApiUrl('auth/login'), { username, password }).pipe(
      tap(res => {
        localStorage.setItem(this.TOKEN_KEY, res.token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(res.user));
        this.currentUserSubject.next(res.user);
      })
    );
  }

  refreshProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(this.getApiUrl('auth/me')).pipe(
      tap(user => {
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        this.currentUserSubject.next(user);
      })
    );
  }

  logout(redirect = true): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.currentUserSubject.next(null);
    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  changePassword(currentPassword: string, newPassword: string): Observable<any> {
    return this.http.post(this.getApiUrl('auth/change-password'), { currentPassword, newPassword });
  }
}
