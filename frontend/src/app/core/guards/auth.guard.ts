import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const moduleGuard = (requiredModule: 'QUALITY' | 'COE' | 'ADMIN'): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isLoggedIn) {
      return router.createUrlTree(['/login']);
    }

    if (requiredModule === 'ADMIN' && authService.isAdmin) return true;
    if (requiredModule === 'QUALITY' && authService.canAccessQuality) return true;
    if (requiredModule === 'COE' && authService.canAccessCoe) return true;

    return router.createUrlTree([authService.getDefaultRoute()]);
  };
};
