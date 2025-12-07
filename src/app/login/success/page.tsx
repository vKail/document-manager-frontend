'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { Loader2 } from 'lucide-react';

function SSOSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setToken = useAuthStore((state) => state.setToken);

  useEffect(() => {
    const token = searchParams.get('token');
    
    if (token) {
      setToken(token);
      router.push('/documents');
    } else {
      router.push('/login');
    }
  }, [searchParams, setToken, router]);

  return (
    <div className="flex flex-col items-center gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-[#58111A]" />
      <p className="text-[#58111A] font-medium">Autenticando...</p>
    </div>
  );
}

export default function SSOSuccessPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7]">
      <Suspense fallback={
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-[#58111A]" />
          <p className="text-[#58111A] font-medium">Cargando...</p>
        </div>
      }>
        <SSOSuccessContent />
      </Suspense>
    </div>
  );
}
