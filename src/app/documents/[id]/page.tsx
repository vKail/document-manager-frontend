'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';

const PdfViewer = dynamic(
  () => import('@/features/documents/components/pdf-viewer').then((mod) => mod.PdfViewer),
  { 
    ssr: false,
    loading: () => <div className="h-[600px] w-full bg-muted/10 animate-pulse rounded-lg" />
  }
);
import { ReplyDocumentDialog } from '@/features/documents/components/reply-document-dialog';
import { Button } from '@/components/ui/button';
import { 
  ArrowLeft, 
  Reply, 
  Forward, 
  Printer, 
  MoreVertical, 
  User,
  Calendar,
  Clock
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useAuthStore } from '@/stores/auth-store';
import { formatDate, formatTime, getStatusLabel, getStatusColor } from '@/lib/format-utils';

interface DocumentDetail {
  id: string;
  subject: string;
  status: string;
  createdAt: string;
  content: string; 
  senderId?: string;
  recipientId?: string;
  recipientIds?: string[];
  metadata?: {
    [key: string]: string;
  };
  permissions?: {
    canPrint: boolean;
    canCopy: boolean;
  };
  type?: string; // e.g., OFICIO
  body?: string; // Reply body content usually comes as body, while main doc has content? Checking user spec.
  replies?: {
    id: string;
    subject: string;
    body: string;
    senderId: string;
    createAt: string;
  }[];
}

export default function ViewDocumentPage() {
  const params = useParams();
  const id = params.id as string;
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // State for dynamic user details
  const [senderName, setSenderName] = useState<string>('Desconocido');
  const [recipientNames, setRecipientNames] = useState<string[]>([]);

  const { user } = useAuthStore(); // Current user to check "me"

  const resolveUserName = useCallback(async (userId: string): Promise<string> => {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) return userId;

      try {
          const res = await apiClient.get(`/users/${userId}`);
          const data = res.data;
          console.log(`[resolveUserName] Debug for ${userId}:`, data);
          
          if (data?.name) return data.name;
          if (data?.fullName) return data.fullName;
          
          // Heuristic for encrypted Key Mismatch: Find the name value
          if (data && typeof data === 'object') {
             const values = Object.values(data);
             const nameCandidate = values.find(val => 
                 typeof val === 'string' && 
                 val.length > 2 &&
                 !/^[0-9a-f]{8}-[0-9a-f]{4}/i.test(val) && // Not UUID
                 !val.includes('@') && // Not Email
                 !/^\d+$/.test(val) // Not just digits (cedula)
             );
             console.log(`[resolveUserName] Heuristic candidate:`, nameCandidate);
             if (nameCandidate) return nameCandidate as string;
          }

          return userId;
      } catch (e) {
          console.warn(`Could not fetch user ${userId}`, e);
          return userId;
      }
  }, []);

  const fetchDocument = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const response = await apiClient.get(`/documents/${id}`);
      const docData = response.data;
      
      // Normalize Date Fields (backend snake_case vs frontend camelCase fallback)
      if (!docData.createdAt && docData.created_at) {
          docData.createdAt = docData.created_at;
      }
      if (docData.replies && Array.isArray(docData.replies)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          docData.replies = docData.replies.map((r: any) => ({
              ...r,
              createAt: r.createAt || r.createdAt || r.created_at
          }));
      }
      
      // Fetch Sender Details
      if (docData.senderId) {
           if (user?.id === docData.senderId) {
               setSenderName("Mí");
           } else {
               const name = await resolveUserName(docData.senderId);
               setSenderName(name);
           }
      }

      // Handle Multiple Recipients
      let ids: string[] = [];
      
      if (docData.recipientIds && Array.isArray(docData.recipientIds)) {
          ids = docData.recipientIds;
      } else if (docData.recipientId) {
          ids = [docData.recipientId];
      } else if (docData.metadata?.recipientIds) {
           const metaIds = docData.metadata.recipientIds;
           ids = Array.isArray(metaIds) ? metaIds : [metaIds];
      } else if (docData.metadata?.recipientId) {
           ids = [docData.metadata.recipientId];
      }
      
      if (ids.length > 0) {
          const namesPromises = ids.map(async (uid: string) => {
              if (user?.id === uid) return "Mí";
              return await resolveUserName(uid);
          });
          
          const resolvedNames = await Promise.all(namesPromises);
          setRecipientNames(resolvedNames);
      } else {
          setRecipientNames(['Desconocido']);
      }

      // Normalize Permissions
      if (docData.permissions) {
          // Present
      } else if (docData.metadata?.permissions) {
          const metaParams = docData.metadata.permissions;
           if (typeof metaParams === 'string') {
              try {
                 docData.permissions = JSON.parse(metaParams);
              } catch {
                 docData.permissions = { canPrint: true, canCopy: true };
              }
           } else {
              docData.permissions = metaParams;
           }
      } 
      
      if (!docData.permissions) {
           docData.permissions = { canPrint: true, canCopy: true };
      }

      setDoc(docData);

    } catch (error) {
      console.error('Error fetching document', error);
    } finally {
      setIsLoading(false);
    }
  }, [id, user?.id, resolveUserName]);

  useEffect(() => {
    fetchDocument();
  }, [fetchDocument]);



  if (isLoading) {
    return <div className="flex h-full items-center justify-center p-8">Cargando documento...</div>;
  }

  if (!doc) {
    return <div className="p-8 text-center">Documento no encontrado.</div>;
  }

  const isSentBox = doc.status === 'OUTBOX' || doc.status === 'SENT';

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] gap-6">
      {/* Top Bar: Breadcrumbs & Navigation */}
      <div className="flex items-center gap-4">
        <Link href="/documents">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/documents">Documentos</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href={`/documents?box=${doc.status.toLowerCase()}`}>
                {getStatusLabel(doc.status)}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="max-w-[200px] truncate">
                {doc.subject}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-1 gap-6 overflow-hidden">
        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-zinc-950 rounded-xl border shadow-sm overflow-hidden">
          
          {/* Header Section (Gmail Style) */}
          <div className="p-6 flex flex-col gap-4 border-b">
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-2xl font-semibold text-[#1A1A1A] dark:text-white leading-tight">
                {doc.subject}
                <Badge variant={getStatusColor(doc.status) as "default" | "secondary" | "destructive" | "outline"} className="ml-3 align-middle text-xs font-normal">
                  {getStatusLabel(doc.status)}
                </Badge>
              </h1>
              
              <div className="flex items-center gap-1">
                {doc.permissions?.canPrint !== false && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Printer className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Imprimir</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                )}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Más opciones</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>

            {/* Sender/Receiver Metadata Row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10 border">
                  <AvatarImage src="" /> 
                  <AvatarFallback className="bg-[#58111A] text-white">
                    <User className="h-5 w-5" />
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col text-sm">
                  {isSentBox ? (
                       // Sent Box Logic: Show 'From Me' and 'To Receiver'
                       <>
                           <span className="font-semibold text-[#1A1A1A] dark:text-white">
                               De: <span className="text-[#58111A]">Mí</span>
                           </span>
                           <span className="text-muted-foreground text-xs">
                               Para: {recipientNames.join(", ")}
                           </span>
                           {/* Debug Probe */}
                           {recipientNames.includes('Desconocido') && (
                              <div className="hidden">
                                 Scanning...
                              </div>
                           )}
                       </>
                  ) : (
                      // Inbox Logic: Show 'From Sender'
                      <>
                           <span className="font-semibold text-[#1A1A1A] dark:text-white">
                               {senderName} 
                               <span className="text-muted-foreground font-normal ml-1">
                                   {/* Email info can go here if available */}
                               </span>
                           </span>
                           <span className="text-xs text-muted-foreground flex items-center gap-1">
                               para mí <ChevronDownIcon className="h-3 w-3" />
                           </span>
                      </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="hidden sm:inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(doc.createdAt)}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatTime(doc.createdAt)}
                </span>
                
                <div className="ml-2 flex items-center border rounded-md bg-muted/50">
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none border-r">
                    <Reply className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none">
                    <Forward className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            
            {/* Action Bar for Replies */}
            {doc.type === 'OFICIO' && (
               <div className="flex justify-end pt-2">
                   <ReplyDocumentDialog 
                      documentId={doc.id}
                      defaultSubject={doc.subject}
                      onReplySuccess={fetchDocument}
                   />
               </div>
            )}
          </div>

          {/* Body / PDF Viewer */}
          <div className="flex-1 bg-muted/10 p-4 overflow-auto min-h-0">
             {/* PDF Viewer Container */}
             <div className="h-full w-full rounded-lg border bg-white shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between px-4 py-2 bg-muted/20 border-b">
                   <div className="flex items-center gap-2 text-sm font-medium">
                      <FileIcon className="h-4 w-4 text-red-600" />
                      <span>Documento.pdf</span>
                   </div>
                   {doc.permissions?.canPrint !== false && (
                       <Button variant="link" size="sm" className="h-auto p-0 text-[#58111A]" onClick={async () => {
                          try {
                            const response = await apiClient.get(`/documents/${id}/file`, { responseType: 'blob' });
                            const url = window.URL.createObjectURL(new Blob([response.data]));
                            const link = window.document.createElement('a');
                            link.href = url;
                            link.setAttribute('download', `${doc.subject}.pdf`);
                            window.document.body.appendChild(link);
                            link.click();
                            link.remove();
                          } catch (e) {
                            console.error("Download failed", e);
                          }
                       }}>
                          Descargar
                       </Button>
                   )}
                </div>
                <div className="flex-1 relative">
                  <PdfViewer 
                    documentId={id} 
                    isEncrypted={doc.metadata?.category === 'ENCRYPTED' || doc.metadata?.category === 'CIFRADO'} 
                    canCopy={doc.permissions?.canCopy !== false}
                   />
                </div>
             </div>
          </div>
        </div>
      </div>

      
      {/* Replies Section */}
      {doc.replies && doc.replies.length > 0 && (
          <div className="flex flex-col gap-4 pb-8">
              <h3 className="text-lg font-semibold ml-1">Respuestas ({doc.replies.length})</h3>
              {doc.replies.map((reply) => (
                  <div key={reply.id} className="bg-white dark:bg-zinc-950 rounded-xl border shadow-sm p-6">
                      <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                             <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-blue-600 text-white text-xs">RE</AvatarFallback>
                             </Avatar>
                             <div className="flex flex-col">
                                 <span className="text-sm font-medium">{reply.subject}</span>
                                 <span className="text-xs text-muted-foreground">{formatDate(reply.createAt)}</span>
                             </div>
                          </div>
                      </div>
                      <div className="text-sm text-muted-foreground pl-10 border-l-2 ml-4">
                          {reply.body}
                      </div>
                  </div>
              ))}
          </div>
      )}
    </div>
  );
}

function ChevronDownIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function FileIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  )
}
