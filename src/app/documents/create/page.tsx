'use client';

import { CreateDocumentForm } from '@/features/documents/components/create-document-form';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function CreateDocumentPage() {
  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/documents">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-[#58111A]">Redactar Nuevo Documento</h1>
      </div>
      
      <CreateDocumentForm />
    </div>
  );
}
