'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { saveOfflineDocument } from '@/lib/db';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from 'sonner';
import { Loader2, Save, Check, ChevronsUpDown } from 'lucide-react';
import { cn } from "@/lib/utils";
import { useDebounce } from '@/hooks/use-debounce'; // We'll need to create this hook or implement debounce manually

const formSchema = z.object({
  recipientId: z.string().min(1, 'Seleccione un destinatario'),
  type: z.enum(['OFICIO', 'MEMORANDO']),
  category: z.enum(['NORMAL', 'CIFRADO']),
  subject: z.string().min(5, 'El asunto es muy corto'),
  content: z.string().min(10, 'El contenido es muy corto'),
  password: z.string().optional(),
  file: z.any().optional(),
}).refine((data) => {
  if (data.category === 'CIFRADO' && !data.password) {
    return false;
  }
  return true;
}, {
  message: "La contraseña es requerida para documentos cifrados",
  path: ["password"],
});

export default function EditorPage() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [submitAction, setSubmitAction] = useState<'SEND' | 'DRAFT'>('SEND');

  // Fetch users for autocomplete
  const { data: users, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users', debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery) return [];
      const res = await apiClient.get(`/users?q=${debouncedQuery}`);
      return res.data; 
    },
    enabled: debouncedQuery.length > 0,
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: 'OFICIO',
      category: 'NORMAL',
      subject: '',
      content: '',
    },
  });

  const category = form.watch('category');

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema> & { status?: string }) => {
      const formData = new FormData();
      formData.append('recipientId', values.recipientId);
      formData.append('type', values.type);
      formData.append('category', values.category);
      formData.append('subject', values.subject);
      formData.append('content', values.content);
      if (values.password) formData.append('password', values.password);
      if (values.file?.[0]) formData.append('file', values.file[0]);
      
      // Handle Status (DRAFT or SENT check on backend)
      if (values.status) {
          formData.append('status', values.status);
      }

      return apiClient.post('/documents', formData);
    },
    onSuccess: (_, variables) => {
      if (variables.status === 'DRAFT') {
         toast.success('Borrador guardado exitosamente');
         router.push('/documents?box=drafts');
      } else {
         toast.success('Documento enviado correctamente');
         router.push('/documents?box=sent');
      }
    },
    onError: async (error: unknown, variables) => {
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
              ...variables,
              userId,
              status: 'NO_ENVIADO',
              file: variables.file?.[0], 
            });
            toast.warning('Sin conexión. Documento guardado en "No Enviados".');
            router.push('/documents/offline');
        } catch (saveError) {
            console.error("Failed to save offline", saveError);
            toast.error('Error de red y no se pudo guardar offline.');
        }
      } else {
        console.error('Submission error:', error);
        toast.error('Error al enviar el documento');
      }
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    mutation.mutate({
        ...values,
        status: submitAction === 'DRAFT' ? 'DRAFT' : undefined
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-primary">Redactar Documento</h2>
      </div>

      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de Documento</FormLabel>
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
                        <SelectItem value="CIFRADO">Cifrado</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {category === 'CIFRADO' && (
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contraseña de Cifrado</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="Ingrese una contraseña segura" {...field} />
                    </FormControl>
                    <FormDescription>
                      Esta contraseña será necesaria para abrir el documento.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="recipientId"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Destinatario</FormLabel>
                  <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={open}
                          className={cn(
                            "w-full justify-between",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value
                            ? users?.find((user: { id: string; name: string }) => user.id === field.value)?.name || "Usuario seleccionado"
                            : "Buscar destinatario..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[400px] p-0">
                      <Command shouldFilter={false}>
                        <CommandInput 
                          placeholder="Buscar por nombre..." 
                          value={searchQuery}
                          onValueChange={setSearchQuery}
                        />
                        <CommandList>
                          {isLoadingUsers && <div className="py-6 text-center text-sm">Buscando...</div>}
                          {!isLoadingUsers && users?.length === 0 && (
                            <CommandEmpty>No se encontraron usuarios.</CommandEmpty>
                          )}
                          {!isLoadingUsers && users?.map((user: { id: string; name: string; email: string }) => (
                            <CommandItem
                              value={user.id} // We use ID as value but display name
                              key={user.id}
                              onSelect={() => {
                                form.setValue("recipientId", user.id);
                                setOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  user.id === field.value ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span>{user.name}</span>
                                <span className="text-xs text-muted-foreground">{user.email}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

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

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contenido</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Escriba el contenido del documento..." 
                      className="min-h-[200px]"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="file"
              render={({ field: { onChange, ...rest } }) => (
                <FormItem>
                  <FormLabel>Adjuntar Archivo (Opcional)</FormLabel>
                  <FormControl>
                    <Input 
                      type="file" 
                      onChange={(e) => {
                        onChange(e.target.files);
                      }}{...rest}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-between items-center">
              <Button variant="outline" type="button" onClick={() => router.back()}>
                Cancelar
              </Button>
              
              <div className="flex space-x-3">
                  <Button 
                    type="submit" 
                    variant="secondary"
                    onClick={() => setSubmitAction('DRAFT')}
                    disabled={mutation.isPending}
                  >
                    Guardar Borrador
                  </Button>
                  
                  <Button 
                    type="submit" 
                    onClick={() => setSubmitAction('SEND')}
                    disabled={mutation.isPending}
                    className="bg-[#58111A] hover:bg-[#58111A]/90"
                  >
                    {mutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-2 h-4 w-4" />
                    )}
                    Enviar Documento
                  </Button>
              </div>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
