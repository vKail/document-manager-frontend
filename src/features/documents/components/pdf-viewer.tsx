'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Loader2, AlertCircle, Lock } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Document, Page, pdfjs } from 'react-pdf';
import { cn } from "@/lib/utils";

// Configure PDF Worker
// Use CDN to avoid webpack/nextjs bundling issues with the worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';

const PDF_OPTIONS = {
  cMapUrl: `//unpkg.com/pdfjs-dist@${pdfjs.version}/cmaps/`,
  cMapPacked: true,
};

interface PdfViewerProps {
  documentId: string;
  isEncrypted?: boolean;
  canCopy?: boolean;
}

export function PdfViewer({ documentId, isEncrypted = false, canCopy = true, className }: PdfViewerProps & { className?: string }) {
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number | null>(null);

  // Password Handling
  const [password, setPassword] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  // If encrypted, we strictly require a password submission before attempting to render
  const [isPasswordRequired, setIsPasswordRequired] = useState(isEncrypted);
  const [hasSubmittedPassword, setHasSubmittedPassword] = useState(!isEncrypted);

  useEffect(() => {
    let isActive = true;

    const fetchPdf = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch as ArrayBuffer to avoid detached buffer issues with Blob/Axios
        const response = await apiClient.get(`/documents/${documentId}/file`, {
          responseType: 'arraybuffer',
        });

        if (isActive) {
           // Create a new Blob from the array buffer (copies data)
           const blob = new Blob([response.data], { type: 'application/pdf' });
           setPdfBlob(blob);
        }
      } catch (err: unknown) {
        console.error('Error fetching PDF:', err);
        if (isActive) {
           setError('No se pudo cargar el documento. Verifique su conexión o permisos.');
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    if (documentId) {
      fetchPdf();
    }

    return () => {
      isActive = false;
    };
  }, [documentId]);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
    // If getting here means the password worked (or file wasn't encrypted)
    setIsPasswordRequired(false);
  }

  function onPassword() {
    // This is called by react-pdf if it detects encryption
    setIsPasswordRequired(true);
    setHasSubmittedPassword(false); // Re-show prompt if internal check fails
  }

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPassword(inputPassword);
    setHasSubmittedPassword(true); // Allow rendering attempt
  };



  const [options, setOptions] = useState({
    ...PDF_OPTIONS,
    password: ''
  });

  useEffect(() => {
    setOptions(prev => {
      if (prev.password === password) return prev;
      return { ...PDF_OPTIONS, password };
    });
  }, [password]);

  if (isLoading) {
    return (
      <div className="flex h-[600px] items-center justify-center bg-muted/10 rounded-lg border">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <span className="ml-4 text-lg text-muted-foreground">Cargando documento seguro...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="max-w-md mx-auto mt-10">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  
  // Decide whether to show the document
  // If it's encrypted metadata-wise, we don't render <Document> until user submits something.
  const shouldRenderDocument = pdfBlob && hasSubmittedPassword;

  return (
    <div 
      className={cn(
        "absolute inset-0 h-full w-full flex flex-col items-center bg-zinc-100 dark:bg-zinc-900 rounded-lg shadow-sm border overflow-y-auto p-4", 
        !canCopy && "select-none",
        className
      )}
      onContextMenu={(e) => {
        if (!canCopy) {
          e.preventDefault();
        }
      }}
    >
      
      {(!hasSubmittedPassword || isPasswordRequired) && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
           <form onSubmit={handlePasswordSubmit} className="max-w-sm w-full space-y-4 bg-card p-6 rounded-xl shadow-xl border">
              <div className="flex flex-col items-center text-center space-y-2">
                 <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <Lock className="h-6 w-6 text-primary" />
                 </div>
                 <h3 className="text-lg font-semibold">Documento Protegido</h3>
                 <p className="text-sm text-muted-foreground">Este archivo está encriptado. Ingrese la contraseña para visualizarlo.</p>
              </div>
              
              <div className="space-y-2">
                 <Input
                   type="password"
                   placeholder="Contraseña del documento"
                   value={inputPassword}
                   onChange={(e) => setInputPassword(e.target.value)}
                   className="text-center"
                   autoFocus
                 />
                 <Button type="submit" className="w-full">
                   Desbloquear
                 </Button>
              </div>
           </form>
        </div>
      )}

      {shouldRenderDocument && (
        <Document
          file={pdfBlob}
          onLoadSuccess={onDocumentLoadSuccess}
          onPassword={onPassword}
          options={options}
          loading={
             <div className="flex items-center gap-2 mt-20">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span>Desencriptando...</span>
             </div>
          }
          error={
             <div className="mt-20 text-red-500 font-medium">
                Error al cargar el PDF. La contraseña podría ser incorrecta.
             </div>
          }
          className="max-w-full shadow-lg"
        >
          {Array.from(new Array(numPages), (el, index) => (
            <div key={`page_${index + 1}`} className="mb-4">
                 <Page 
                   pageNumber={index + 1} 
                   renderTextLayer={canCopy} 
                   renderAnnotationLayer={canCopy}
                   className="max-w-full"
                   width={800} // Reasonable default width
                 />
            </div>
          ))}
        </Document>
      )}
    </div>
  );
}
