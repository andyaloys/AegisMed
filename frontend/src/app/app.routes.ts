import { Routes } from '@angular/router';
import { MainLayoutComponent } from './shared/layout/main-layout/main-layout.component';
import { authGuard, moduleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/overview/overview.component').then(m => m.OverviewComponent)
      },
      // Dedicated Dashboard Mutu NSI
      {
        path: 'nsi-dashboard',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/nsi-dashboard/nsi-dashboard.component').then(m => m.NsiDashboardComponent)
      },
      // NSI Audit Module
      {
        path: 'nsi-audit',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/nsi-audit/nsi-audit.component').then(m => m.NsiAuditComponent)
      },
      {
        path: 'nsi-indicators/:indicatorId/input',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/nsi-indicators/nsi-audit-input.component').then(m => m.NsiAuditInputComponent)
      },
      {
        path: 'nsi-indicators/:indicatorId/edit/:submissionId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/nsi-indicators/nsi-audit-input.component').then(m => m.NsiAuditInputComponent)
      },
      {
        path: 'nsi-indicators/:indicatorId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/nsi-indicators/nsi-indicator-detail.component').then(m => m.NsiIndicatorDetailComponent)
      },
      // PDSA Module
      {
        path: 'pdsa',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/pdsa/pdsa.component').then(m => m.PdsaComponent)
      },
      // Project Improvement IGD
      {
        path: 'project-improvement-igd/dashboard',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-dashboard/ugd-dashboard.component').then(m => m.UgdDashboardComponent)
      },
      {
        path: 'ugd-dashboard',
        redirectTo: 'project-improvement-igd/dashboard',
        pathMatch: 'full'
      },
      {
        path: 'project-improvement-igd/:indicatorId/input',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-case-input.component').then(m => m.UgdCaseInputComponent)
      },
      {
        path: 'project-improvement-igd/:indicatorId/edit/:caseId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-case-input.component').then(m => m.UgdCaseInputComponent)
      },
      {
        path: 'project-improvement-igd/:indicatorId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-cases.component').then(m => m.UgdCasesComponent)
      },
      // Backward compatibility aliases for ugd-cases
      {
        path: 'ugd-cases/:indicatorId/input',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-case-input.component').then(m => m.UgdCaseInputComponent)
      },
      {
        path: 'ugd-cases/:indicatorId/edit/:caseId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-case-input.component').then(m => m.UgdCaseInputComponent)
      },
      {
        path: 'ugd-cases/:indicatorId',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/ugd-cases/ugd-cases.component').then(m => m.UgdCasesComponent)
      },
      // CAPA Module
      {
        path: 'capa',
        canActivate: [moduleGuard('QUALITY')],
        loadComponent: () => import('./features/capa/capa.component').then(m => m.CapaComponent)
      },
      // Centre of Excellence (CoE) Module
      {
        path: 'coe/dashboard',
        canActivate: [moduleGuard('COE')],
        loadComponent: () => import('./features/coe-dashboard/coe-dashboard.component').then(m => m.CoeDashboardComponent)
      },
      {
        path: 'coe/tracker/input',
        canActivate: [moduleGuard('COE')],
        loadComponent: () => import('./features/coe-tracker/coe-case-input.component').then(m => m.CoeCaseInputComponent)
      },
      {
        path: 'coe/tracker/edit/:caseId',
        canActivate: [moduleGuard('COE')],
        loadComponent: () => import('./features/coe-tracker/coe-case-input.component').then(m => m.CoeCaseInputComponent)
      },
      {
        path: 'coe/tracker',
        canActivate: [moduleGuard('COE')],
        loadComponent: () => import('./features/coe-tracker/coe-tracker.component').then(m => m.CoeTrackerComponent)
      },
      // Administration (Admin Only)
      {
        path: 'users',
        canActivate: [moduleGuard('ADMIN')],
        loadComponent: () => import('./features/user-management/user-management.component').then(m => m.UserManagementComponent)
      },
      {
        path: 'audit-logs',
        canActivate: [moduleGuard('ADMIN')],
        loadComponent: () => import('./features/audit-logs/audit-logs.component').then(m => m.AuditLogsComponent)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
