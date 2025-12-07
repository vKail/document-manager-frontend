import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { FileText, Send, Inbox, WifiOff, LogOut } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';

const sidebarItems = [
  { icon: FileText, label: 'Elaboración', href: '/documents/drafts' },
  { icon: Send, label: 'Enviados', href: '/documents/sent' },
  { icon: Inbox, label: 'Recibidos', href: '/documents/received' },
  { icon: WifiOff, label: 'No Enviados', href: '/documents/offline' },
];

export function Sidebar() {
  const pathname = usePathname();
  const logout = useAuthStore((state) => state.logout);

  return (
    <aside className="w-64 bg-[#58111A] text-white flex flex-col h-screen fixed left-0 top-0">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-[#D4AF37]">Conchevino Docs</h1>
      </div>
      
      <nav className="flex-1 px-4 space-y-2">
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors",
                isActive 
                  ? "bg-[#D4AF37] text-[#58111A] font-medium" 
                  : "hover:bg-white/10 text-white/90"
              )}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <button 
          onClick={() => logout()}
          className="flex items-center gap-3 px-4 py-3 w-full text-left text-white/90 hover:bg-white/10 rounded-lg transition-colors"
        >
          <LogOut size={20} />
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}
