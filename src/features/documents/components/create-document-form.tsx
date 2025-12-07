'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { apiClient, vigenereCipher } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Upload } from 'lucide-react';
import { UserSearch } from './user-search';

const formSchema = z.object({
  subject: z.string().min(1, 'El asunto es requerido'),
  recipientIds: z.array(z.string()).min(1, 'Seleccione al menos un destinatario'),
  category: z.enum(['NORMAL', 'ENCRYPTED']),
  type: z.enum(['OFICIO', 'MEMORANDO']),
  password: z.string().optional(),
  canPrint: z.boolean().optional(),
  canCopy: z.boolean().optional(),
  file: z.any()
    .refine((files) => files?.length === 1, 'Seleccione un archivo PDF')
    .refine((files) => files?.[0]?.type === 'application/pdf', 'Solo se permiten archivos PDF'),
}).refine((data) => {
  if (data.category === 'ENCRYPTED' && !data.password) {
    return false;
  }
  return true;
}, {
  message: "La contraseña es requerida para documentos encriptados",
  path: ["password"],
});

import { useRouter } from 'next/navigation';
import { saveOfflineDocument } from '@/lib/db';
import { Save } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';

// ... (existing imports)

export function CreateDocumentForm() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [submitAction, setSubmitAction] = useState<'SEND' | 'DRAFT'>('SEND');

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      subject: '',
      recipientIds: [],
      category: 'NORMAL',
      type: 'OFICIO',
      password: '',
      canPrint: true,
      canCopy: false,
    },
  });

  const category = form.watch('category');

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const file = values.file[0];
      const recipientIds = values.recipientIds;

      const documentData = {
        subject: values.subject,
        recipientIds,
        category: values.category,
        type: values.type,
        password: values.password,
        permissions: values.category === 'ENCRYPTED' ? {
          canPrint: values.canPrint ?? true,
          canCopy: values.canCopy ?? false
        } : undefined,
        status: submitAction === 'DRAFT' ? 'DRAFT' : undefined
      };

      const payload = {
        metadata: documentData,
        status: submitAction === 'DRAFT' ? 'DRAFT' : undefined
      };

      // Manual Encryption of Payload
      const jsonString = JSON.stringify(payload);
      const key = process.env.NEXT_PUBLIC_VIGENERE_KEY || 'KEY';
      const encryptedPayload = vigenereCipher(jsonString, key, false);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('payload', encryptedPayload);
      
      // Also append status explicitly if backend expects it in root or for offline usage
      if (submitAction === 'DRAFT') {
        formData.append('status', 'DRAFT');
      }

      await apiClient.post('/documents', formData);

      if (submitAction === 'DRAFT') {
         toast.success('Borrador guardado exitosamente');
         router.push('/documents?box=drafts');
      } else {
         toast.success('Documento enviado exitosamente');
         form.reset();
         router.push('/documents?box=sent');
      }

    } catch (error: unknown) {
      console.error(error);
      
      const err = error as { code?: string; message?: string };
      const isNetworkError = 
          err.code === 'ERR_NETWORK' || 
          err.message === 'Network Error' || 
          !navigator.onLine ||
          err.message?.includes('Network');
          
      if (isNetworkError) {
        try {
            // Robust ID extraction
            let userId = user?.id;
            if (!userId && token) {
                try {
                    const payload = JSON.parse(atob(token.split('.')[1]));
                    userId = payload.sub;
                } catch {}
            }
            userId = userId || 'unknown';

            await saveOfflineDocument({
                userId: userId, 
                recipientId: values.recipientIds[0], // DB schema might expect string
                recipientIds: values.recipientIds,
                type: values.type,
                category: values.category,
                subject: values.subject,
                content: "Documento PDF Adjunto", // Placeholder as this form has no content field
                status: 'NO_ENVIADO',
                file: values.file[0], 
                password: values.password,
                permissions: values.category === 'ENCRYPTED' ? {
                  canPrint: values.canPrint ?? true,
                  canCopy: values.canCopy ?? false
                } : undefined
            });
            toast.warning('Sin conexión. Documento guardado en "No Enviados".');
            router.push('/documents/offline');
        } catch (saveError) {
            console.error("Failed to save offline", saveError);
            toast.error('Error de red y no se pudo guardar offline.');
        }
      } else {
        toast.error('Error al enviar el documento');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-[#58111A]">Nuevo Documento</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Asunto</FormLabel>
                  <FormControl>
                    <Input placeholder="Asunto del documento" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione tipo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="OFICIO">Oficio</SelectItem>
                        <SelectItem value="MEMORANDO">Memorando</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione categoría" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NORMAL">Normal</SelectItem>
                        <SelectItem value="ENCRYPTED">Encriptado</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {category === 'ENCRYPTED' && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contraseña del Documento</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="Clave para desencriptar" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex items-center space-x-6 p-4 border rounded-md bg-muted/20">
                    <FormField
                      control={form.control}
                      name="canPrint"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Permitir Impresión
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="canCopy"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Permitir Copia
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />
                </div>
              </div>
            )}

            <FormField
              control={form.control}
              name="recipientIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Destinatarios</FormLabel>
                  <FormControl>
                    <UserSearch value={field.value || []} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Archivo PDF</FormLabel>
                  <FormControl>
                    <Input 
                      type="file" 
                      accept="application/pdf" 
                      {...field}
                      value={undefined}
                      onChange={(e) => {
                        field.onChange(e.target.files);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-4 pt-2">
                <Button 
                    type="submit" 
                    variant="secondary" 
                    className="flex-1"
                    onClick={() => setSubmitAction('DRAFT')}
                    disabled={isLoading}
                >
                  <Save className="mr-2 h-4 w-4" />
                  Guardar Borrador
                </Button>
                
                <Button 
                    type="submit" 
                    className="flex-1 bg-[#58111A] hover:bg-[#58111A]/90 text-white" 
                    onClick={() => setSubmitAction('SEND')}
                    disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  Enviar Documento
                </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
