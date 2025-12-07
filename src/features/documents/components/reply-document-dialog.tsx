'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { apiClient } from '@/lib/api-client'; // Assumes interceptor handles basic auth
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { toast } from 'sonner';
import { Loader2, Reply, Upload } from 'lucide-react';

const replySchema = z.object({
  subject: z.string().min(1, 'El asunto es requerido'),
  content: z.string().min(1, 'El mensaje es requerido'),
  file: z.any().optional(), // File is optional
});

interface ReplyDocumentDialogProps {
  documentId: string;
  defaultSubject: string;
  onReplySuccess: () => void;
}

export function ReplyDocumentDialog({ documentId, defaultSubject, onReplySuccess }: ReplyDocumentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.infer<typeof replySchema>>({
    resolver: zodResolver(replySchema),
    defaultValues: {
      subject: defaultSubject.startsWith('RE:') ? defaultSubject : `RE: ${defaultSubject}`,
      content: '',
      file: undefined,
    },
  });

  async function onSubmit(values: z.infer<typeof replySchema>) {
    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('subject', values.subject);
      formData.append('body', values.content); // Mapping 'content' to 'body' as per spec
      
      // Handle File
      if (values.file && values.file.length > 0) {
        formData.append('file', values.file[0]);
      }

      // Handle Metadata (Sending minimal metadata or empty object as string/json)
      // Spec says: metadata: JSON string or object
      formData.append('metadata', JSON.stringify({
         type: 'REPLY',
         parentDocumentId: documentId
      }));

      await apiClient.post(`/documents/${documentId}/reply`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast.success('Respuesta enviada correctamente');
      setIsOpen(false);
      form.reset();
      onReplySuccess();
    } catch (error) {
      console.error('Error sending reply:', error);
      toast.error('Error al enviar la respuesta');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="default" className="gap-2 bg-[#58111A] hover:bg-[#4a0e16]">
          <Reply className="h-4 w-4" />
          Responder
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Responder Documento</DialogTitle>
          <DialogDescription>
            Envíe una respuesta oficial a este documento. Puede adjuntar un archivo PDF si lo desea.
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Asunto</FormLabel>
                  <FormControl>
                    <Input {...field} />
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
                  <FormLabel>Mensaje</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Escriba su respuesta aquí..." 
                      className="min-h-[100px]"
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
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Archivo adjunto (Opcional)</FormLabel>
                  <FormControl>
                    <div className="flex items-center gap-2">
                        <Input 
                            type="file" 
                            accept="application/pdf"
                            {...field}
                            value={undefined} // Uncontrolled for file input
                            onChange={(e) => {
                                field.onChange(e.target.files);
                            }}
                        />
                        <Upload className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isLoading}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-[#58111A] hover:bg-[#4a0e16]" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enviar Respuesta
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
