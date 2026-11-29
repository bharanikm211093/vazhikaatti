import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { SessionStore } from '@vk/state';

/** The administration portal is for assisted-service operators only. */
export const operatorGuard: CanMatchFn = () => {
  const session = inject(SessionStore);
  return session.isOperator() ? true : inject(Router).createUrlTree(['/auth'], { queryParams: { next: '/admin' } });
};
