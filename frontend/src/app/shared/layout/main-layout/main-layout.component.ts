import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { DashboardService, DashboardData } from '../../../core/services/dashboard.service';
import { AuthService, UserProfile } from '../../../core/services/auth.service';
import { NsiAuditService, NsiCategoryDto } from '../../../core/services/nsi-audit.service';
import { UserManagementService, HospitalSiteDto } from '../../../core/services/user-management.service';
import { FeedbackModalComponent } from '../../components/feedback-modal/feedback-modal.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, FormsModule, FeedbackModalComponent],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit {
  data: DashboardData | null = null;
  sites: HospitalSiteDto[] = [];
  nsiCategories: NsiCategoryDto[] = [];
  activeNsiCategoryExpanded: { [key: string]: boolean } = {};

  currentUser: UserProfile | null = null;

  // Theme & Sidebar States
  theme: 'light' | 'dark' = 'light';
  sidebarCollapsed = false;
  mobileMenuOpen = false;

  // Top-level module accordions (all collapsed by default, auto-open active module)
  moduleExpanded: { [key: string]: boolean } = {
    nsi: false,
    igd: false,
    capa: false,
    coe: false,
    admin: false
  };

  // Sub-accordions inside modules
  activeCategoryExpanded: { [key: string]: boolean } = {
    nsiMaster: false,
    goldenHour: false
  };

  // Shared Site Filter
  selectedSiteId: string | undefined = undefined;

  // Profile Drawer
  profileDrawerOpen = false;

  // Change Password Modal
  changePwdModalOpen = false;
  changePwdSaving = false;
  changePwdError = '';
  changePwdForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

  constructor(
    private dashboardService: DashboardService,
    public authService: AuthService,
    private nsiService: NsiAuditService,
    private userService: UserManagementService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.theme = this.dashboardService.getTheme();
    this.dashboardService.theme$.subscribe(t => this.theme = t);

    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      if (user) {
        if (!this.authService.isCorporate && user.hospitalSiteId) {
          this.selectedSiteId = user.hospitalSiteId;
          this.dashboardService.setSelectedSiteId(user.hospitalSiteId);
        } else {
          this.selectedSiteId = this.dashboardService.getSelectedSiteId();
        }
      }
    });

    this.syncExpandedModuleWithUrl(this.router.url);
    this.router.events
      .pipe(filter(ev => ev instanceof NavigationEnd))
      .subscribe((ev: any) => {
        this.syncExpandedModuleWithUrl(ev.urlAfterRedirects || ev.url);
        // Tutup sidebar mobile saat navigasi
        if (window.innerWidth <= 768) this.mobileMenuOpen = false;
      });

    if (this.authService.isCorporate || this.authService.isAdmin) {
      this.userService.getSites().subscribe({
        next: sites => this.sites = sites,
        error: () => {}
      });
    }

    if (this.authService.canAccessQuality) {
      this.loadNsiCategories();
      this.loadLayoutData();
    }
  }

  private syncExpandedModuleWithUrl(url: string): void {
    if (url.startsWith('/coe')) {
      this.moduleExpanded['coe'] = true;
    } else if (url.startsWith('/nsi') || url.startsWith('/pdsa')) {
      this.moduleExpanded['nsi'] = true;
      if (url.startsWith('/nsi-indicators')) {
        this.activeCategoryExpanded['nsiMaster'] = true;
      }
    } else if (url.startsWith('/project-improvement-igd') || url.startsWith('/ugd')) {
      this.moduleExpanded['igd'] = true;
    } else if (url.startsWith('/capa')) {
      this.moduleExpanded['capa'] = true;
    } else if (url.startsWith('/users') || url.startsWith('/audit-logs')) {
      this.moduleExpanded['admin'] = true;
    }
  }

  toggleModule(mod: string): void {
    if (this.sidebarCollapsed) {
      this.sidebarCollapsed = false;
      this.moduleExpanded[mod] = true;
      return;
    }
    this.moduleExpanded[mod] = !this.moduleExpanded[mod];
  }

  loadNsiCategories(): void {
    this.nsiService.getCategories().subscribe({
      next: (cats) => {
        this.nsiCategories = cats.filter(c => c.sortOrder <= 4);
      },
      error: (err) => console.error('Error loading NSI categories:', err)
    });
  }

  toggleNsiCategory(catId: string): void {
    this.activeNsiCategoryExpanded[catId] = !this.activeNsiCategoryExpanded[catId];
  }

  loadLayoutData(): void {
    const cleanSiteId = (!this.selectedSiteId || this.selectedSiteId === 'undefined' || this.selectedSiteId === 'null')
      ? undefined
      : this.selectedSiteId;
    this.selectedSiteId = cleanSiteId;

    this.dashboardService.getDashboardData(
      cleanSiteId,
      this.dashboardService.getFilterStartMonth(),
      this.dashboardService.getFilterEndMonth()
    ).subscribe({
      next: (res) => {
        this.data = res;
      },
      error: (err) => {
        console.error('Error loading layout metadata:', err);
      }
    });
  }

  onSiteFilterChange(): void {
    const cleanSiteId = (!this.selectedSiteId || this.selectedSiteId === 'undefined' || this.selectedSiteId === 'null')
      ? undefined
      : this.selectedSiteId;
    this.selectedSiteId = cleanSiteId;
    this.dashboardService.setSelectedSiteId(cleanSiteId);
    if (this.authService.canAccessQuality) {
      this.loadLayoutData();
    }
  }

  toggleTheme(): void {
    const nextTheme = this.theme === 'light' ? 'dark' : 'light';
    this.dashboardService.setTheme(nextTheme);
  }

  toggleSidebar(): void {
    if (window.innerWidth <= 768) {
      this.mobileMenuOpen = !this.mobileMenuOpen;
    } else {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    }
  }

  toggleCategory(cat: string): void {
    this.activeCategoryExpanded[cat] = !this.activeCategoryExpanded[cat];
  }

  toggleProfileDrawer(): void {
    this.profileDrawerOpen = !this.profileDrawerOpen;
  }

  closeProfileDrawer(): void {
    this.profileDrawerOpen = false;
  }

  openChangePasswordModal(): void {
    this.changePwdForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
    this.changePwdError = '';
    this.changePwdModalOpen = true;
  }

  submitChangePassword(): void {
    this.changePwdError = '';
    if (!this.changePwdForm.currentPassword || !this.changePwdForm.newPassword) {
      this.changePwdError = 'Semua field wajib diisi.'; return;
    }
    if (this.changePwdForm.newPassword.length < 6) {
      this.changePwdError = 'Password baru minimal 6 karakter.'; return;
    }
    if (this.changePwdForm.newPassword !== this.changePwdForm.confirmPassword) {
      this.changePwdError = 'Konfirmasi password tidak cocok.'; return;
    }
    this.changePwdSaving = true;
    this.authService.changePassword(this.changePwdForm.currentPassword, this.changePwdForm.newPassword).subscribe({
      next: () => {
        this.changePwdSaving = false;
        this.changePwdModalOpen = false;
        alert('Password berhasil diubah. Silakan login ulang.');
        this.authService.logout();
      },
      error: err => {
        this.changePwdSaving = false;
        this.changePwdError = err.error?.message || 'Gagal mengubah password.';
      }
    });
  }

  setSidebarMode(collapsed: boolean): void {
    this.sidebarCollapsed = collapsed;
  }
}
