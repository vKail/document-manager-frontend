'use client';

import { useEffect, useState, Suspense } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Eye, Plus, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatDate, getStatusColor, getStatusLabel } from '@/lib/format-utils';

interface Document {
  id: string;
  subject: string;
  status: string;
  createdAt: string;
}

function DocumentList() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { isAuthenticated, _hasHydrated } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const box = searchParams.get('box') || 'INBOX';

  useEffect(() => {
    // Wait for hydration to finish before checking auth
    if (_hasHydrated && !isAuthenticated) {
      router.push('/login');
      return;
    }

    const fetchDocuments = async () => {
      setIsLoading(true);
      try {
        // Ensure box param is uppercase as per backend requirement (INBOX, OUTBOX, DRAFTS)
        // Map frontend URL params to Backend Enums
        let boxParam = 'INBOX';
        if (box.toLowerCase() === 'sent') boxParam = 'OUTBOX';
        if (box.toLowerCase() === 'drafts') boxParam = 'DRAFTS';
        if (box.toLowerCase() === 'inbox') boxParam = 'INBOX';
        const response = await apiClient.get(`/documents?box=${boxParam}`);
        
        if (Array.isArray(response.data)) {
          console.log('Raw API Response Docs (First 3):', response.data.slice(0, 3)); // DEBUG: Check keys
          // Normalize data (backend might convert to camel or snake)
          const normalizedDocs = response.data.map((d: Document & { created_at?: string }) => ({
             ...d,
             createdAt: d.createdAt || d.created_at || '' // fallback to empty string if missing
          }));
          setDocuments(normalizedDocs);
        } else {
            console.warn('Unexpected response format:', response.data);
            setDocuments([]);
        }
      } catch (error) {
        console.error('Error fetching documents', error);
        // Don't crash the UI on error, just show empty list or error state
        setDocuments([]); 
      } finally {
        setIsLoading(false);
      }
    };

    fetchDocuments();
  }, [isAuthenticated, router, box, _hasHydrated]);

  if (isLoading) {
      return <div className="flex justify-center p-8"><Loader2 className="animate-spin h-8 w-8 text-[#58111A]" /></div>;
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Asunto</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => (
            <TableRow key={doc.id}>
              <TableCell className="font-medium">{doc.subject}</TableCell>
              <TableCell>
                <Badge variant={getStatusColor(doc.status) as "default" | "secondary" | "destructive" | "outline"}>
                  {getStatusLabel(doc.status)}
                </Badge>
              </TableCell>
              <TableCell>{formatDate(doc.createdAt)}</TableCell>
              <TableCell className="text-right">
                <Link href={`/documents/${doc.id}`}>
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4 text-primary" />
                    </Button>
                </Link>
              </TableCell>
            </TableRow>
          ))}
          {documents.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                No hay documentos en la bandeja de {box}.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-[#58111A]">Documentos</h1>
        <Link href="/documents/create">
            <Button className="bg-[#58111A] hover:bg-[#58111A]/90 text-white">
                <Plus className="mr-2 h-4 w-4" /> Nuevo Documento
            </Button>
        </Link>
      </div>
      
      <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin h-8 w-8 text-[#58111A]" /></div>}>
        <DocumentList />
      </Suspense>
    </div>
  );
}
