'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { 
  PenSquare, 
  Inbox, 
  Send, 
  FileText, 
  WifiOff, 
  LogOut 
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

function DocumentsSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const searchParams = useSearchParams();
  const currentBox = searchParams.get('box') || 'inbox';

  const handleLogout = () => {
    logout();
    localStorage.removeItem('token'); // Clear explicit token
    router.push('/login');
  };

  const sidebarItems = [
    { icon: PenSquare, label: 'Redactar', href: '/documents/create' },
    { icon: Inbox, label: 'Recibidos', href: '/documents?box=inbox' },
    { icon: Send, label: 'Enviados', href: '/documents?box=sent' },
    { icon: FileText, label: 'Borradores', href: '/documents?box=drafts' },
    { icon: WifiOff, label: 'No Enviados', href: '/documents/offline' },
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="mt-4 p-4 mb-2 group-data-[collapsible=icon]:p-2 group-data-[collapsible=icon]:mt-4">
        <h1 className="text-xl font-bold text-primary-foreground group-data-[collapsible=icon]:hidden">Gestión Documental</h1>
        <h1 className="hidden text-xl font-bold text-primary-foreground group-data-[collapsible=icon]:block text-center">GD</h1>
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarMenu className="px-2">
          {sidebarItems.map((item) => {
            const isActive = pathname === item.href || (
              pathname === '/documents' && 
              item.href.includes(`?box=${currentBox}`)
            );
            
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton 
                  asChild 
                  isActive={isActive}
                  tooltip={item.label}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton 
              onClick={handleLogout}
              className="text-red-200 hover:text-red-100 hover:bg-red-900/20"
            >
              <LogOut />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export default function DocumentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <Suspense fallback={<div className="w-[260px] border-r bg-muted/10" />}>
        <DocumentsSidebar />
      </Suspense>

      <main className="flex-1 min-w-0 bg-background p-4 md:p-8">
        <div className="mb-4">
          <SidebarTrigger />
        </div>
        {children}
      </main>
    </SidebarProvider>
  );
}
