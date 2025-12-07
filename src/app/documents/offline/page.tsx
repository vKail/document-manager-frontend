'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getOfflineDocuments, deleteOfflineDocument } from '@/lib/db';
import { apiClient, vigenereCipher } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from 'sonner';
import { WifiOff, RefreshCw, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { useAuthStore } from '@/stores/auth-store';

export default function OfflineDocumentsPage() {
  const queryClient = useQueryClient();
  const { user, token } = useAuthStore();

  // Helper to extract ID from token if user object is null
  const getUserId = () => {
    if (user?.id) return user.id;
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.sub || '';
      } catch (e) {
        console.error("Failed to decode token", e);
      }
    }
    return '';
  };

  const userId = getUserId();

  const { data: offlineDocs, isLoading } = useQuery({
    queryKey: ['offline-docs', userId],
    queryFn: () => getOfflineDocuments(userId),
  });

  const retryMutation = useMutation({
    mutationFn: async (doc: { 
      id?: number; 
      recipientIds?: string[];
      recipientId?: string;
      subject: string;
      category: 'NORMAL' | 'CIFRADO' | 'ENCRYPTED';
      type: 'OFICIO' | 'MEMORANDO';
      password?: string;
      permissions?: { canPrint: boolean; canCopy: boolean };
      file?: File 
    }) => {
      // Reconstruct the exact payload structure used in CreateDocumentForm
      const recipientIds = doc.recipientIds || (doc.recipientId ? [doc.recipientId] : []);
      
      const documentData = {
        subject: doc.subject,
        recipientIds: recipientIds,
        category: doc.category,
        type: doc.type,
        password: doc.password,
        permissions: doc.permissions, // Added permissions
        // status is undefined for normal send
      };

      const payload = {
        metadata: documentData,
        // status is undefined for normal send
      };

      // Encrypt Payload
      const jsonString = JSON.stringify(payload);
      const key = process.env.NEXT_PUBLIC_VIGENERE_KEY || 'KEY';
      const encryptedPayload = vigenereCipher(jsonString, key, false);

      const formData = new FormData();
      if (doc.file) {
        formData.append('file', doc.file);
      }
      formData.append('payload', encryptedPayload);

      await apiClient.post('/documents', formData);
      return doc.id;
    },
    onSuccess: async (id) => {
      if (id) await deleteOfflineDocument(id);
      queryClient.invalidateQueries({ queryKey: ['offline-docs'] });
      toast.success('Documento enviado correctamente');
    },
    onError: () => {
      toast.error('Error al reintentar el envío. Verifique su conexión.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await deleteOfflineDocument(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offline-docs'] });
      toast.success('Borrador eliminado');
    },
  });

  if (isLoading) return <div>Cargando borradores offline...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-primary flex items-center">
          <WifiOff className="mr-2" />
          No Enviados
        </h2>
      </div>

      <div className="rounded-md border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asunto</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Fecha Creación</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {offlineDocs?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center h-24 text-muted-foreground">
                  No hay documentos pendientes de envío
                </TableCell>
              </TableRow>
            ) : (
              offlineDocs?.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.subject}</TableCell>
                  <TableCell>{doc.type}</TableCell>
                  <TableCell>
                    {format(doc.createdAt, "d 'de' MMMM, HH:mm", { locale: es })}
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => retryMutation.mutate(doc)}
                      disabled={retryMutation.isPending}
                    >
                      <RefreshCw className={`mr-2 h-4 w-4 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
                      Reintentar
                    </Button>
                    <Button 
                      size="sm" 
                      variant="destructive"
                      onClick={() => deleteMutation.mutate(doc.id!)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
