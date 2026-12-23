'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export function StoreShell({ header, footer, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdminRoute = pathname === '/admin' || pathname?.startsWith('/admin/');
  const prevIsAdminRef = useRef(isAdminRoute);

  useEffect(() => {
    if (prevIsAdminRef.current && !isAdminRoute) {
      router.refresh();
    }
    prevIsAdminRef.current = isAdminRoute;
  }, [isAdminRoute, router]);

  if (isAdminRoute) {
    return children;
  }

  return (
    <>
      {header}
      {children}
      {footer}
    </>
  );
}
