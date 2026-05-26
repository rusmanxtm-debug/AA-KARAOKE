"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Music, BarChart3, Users, Settings, LogOut as LogOutIcon, Shield, Coffee, Home, Printer, Package, ShoppingCart, Tag, FileText, Clock, Layers, Lock, Mail, Smartphone, Building2, Mic2, AlertTriangle } from "lucide-react";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/lib/i18n/LanguageContext"; // Added
import LanguageSwitcher from "@/components/ui/LanguageSwitcher"; // Added
import BranchSwitcher from "@/components/BranchSwitcher";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { t } = useLanguage();
    const pathname = usePathname();
    const isMobileRoute = pathname?.startsWith("/admin/mobile");

    if (isMobileRoute) {
        return <div className="min-h-screen bg-[#050508] text-white font-sans">{children}</div>;
    }

    return (
        <div className="flex h-screen bg-[#111116] text-white font-sans">
            {/* Sidebar */}
            <aside className="w-64 border-r border-white/10 flex flex-col bg-[#0f0f13]">
                <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-violet-600 rounded-lg text-white shadow-lg shadow-violet-600/20">
                            <Shield size={20} />
                        </div>
                        <div>
                            <Link href="/admin">
                                <h1 className="text-lg font-bold text-white hover:text-violet-400 cursor-pointer transition-colors">
                                    Admin
                                </h1>
                            </Link>
                            <p className="text-xs text-gray-400">System</p>
                        </div>
                    </div>
                    <LanguageSwitcher />
                </div>
                
                <div className="px-4 py-3 border-b border-white/10 p-2">
                    <BranchSwitcher />
                </div>

                <nav className="flex-1 p-4 overflow-y-auto custom-scrollbar">
                    <div className="space-y-4">
                        <NavGroup title="Main">
                            <NavItem href="/admin" icon={<LayoutDashboard size={20} />} label={t('sidebar.dashboard')} active={pathname === "/admin"} />
                        </NavGroup>
                        
                        <NavGroup title="Master Data">
                            <NavItem href="/admin/rooms" icon={<Home size={20} />} label={t('sidebar.room_management')} active={pathname?.startsWith("/admin/rooms")} />
                            <NavItem href="/admin/floors" icon={<Layers size={20} />} label={t('sidebar.floor_management')} active={pathname?.startsWith("/admin/floors")} />
                            <NavItem href="/admin/songs" icon={<Music size={20} />} label={t('sidebar.song_database')} active={pathname?.startsWith("/admin/songs")} />
                            <NavItem href="/admin/pemandu-lagu" icon={<Mic2 size={20} />} label="Pemandu Lagu" active={pathname?.startsWith("/admin/pemandu-lagu")} />
                            <NavItem href="/admin/inventory" icon={<Package size={20} />} label={t('sidebar.inventory_products')} active={pathname?.startsWith("/admin/inventory")} />
                            <NavItem href="/admin/videotron" icon={<Smartphone size={20} />} label="Videotron Config" active={pathname?.startsWith("/admin/videotron")} />
                            <NavItem href="/admin/printers" icon={<Printer size={20} />} label="Print Config" active={pathname?.startsWith("/admin/printers")} />
                        </NavGroup>

                        <NavGroup title="Transaksi & Finansial">
                            <NavItem href="/admin/discounts" icon={<Tag size={20} />} label={t('sidebar.discounts_promo')} active={pathname?.startsWith("/admin/discounts")} />
                            <NavItem href="/admin/purchasing" icon={<ShoppingCart size={20} />} label={t('sidebar.purchasing')} active={pathname?.startsWith("/admin/purchasing")} />
                            <NavItem href="/admin/piutang" icon={<AlertTriangle size={20} />} label="Manajemen Piutang" active={pathname?.startsWith("/admin/piutang")} />
                        </NavGroup>

                        <NavGroup title="Operasional & Laporan">
                            <NavItem href="/admin/reports" icon={<BarChart3 size={20} />} label={t('sidebar.reports')} active={pathname?.startsWith("/admin/reports")} />
                        </NavGroup>

                        <NavGroup title="Pengaturan Sistem">
                            <NavItem href="/admin/users" icon={<Users size={20} />} label={t('sidebar.user_management')} active={pathname?.startsWith("/admin/users")} />
                            <NavItem href="/admin/settings/branches" icon={<Building2 size={20} />} label="Branch Management" active={pathname?.startsWith("/admin/settings/branches")} />
                            <NavItem href="/admin/roles" icon={<Lock size={20} />} label={t('sidebar.role_access')} active={pathname?.startsWith("/admin/roles")} />
                            <NavItem href="/admin/settings" icon={<Settings size={20} />} label={t('sidebar.settings')} active={pathname === "/admin/settings"} />
                            <NavItem href="/admin/settings/email" icon={<Mail size={20} />} label="Email Report" active={pathname?.startsWith("/admin/settings/email")} />
                        </NavGroup>
                    </div>
                </nav>

                <div className="p-4 border-t border-white/10">
                    <button onClick={async () => {
                        try {
                            await fetch('/api/custom-logout', { cache: 'no-store' });
                        } catch (e) {
                            console.error(e);
                        }
                        window.location.href = "/login";
                    }} className="flex items-center gap-3 px-4 py-2.5 text-gray-400 hover:bg-white/5 hover:text-white rounded-lg w-full transition-colors mt-2 text-sm font-medium text-left">
                        <LogOutIcon size={20} />
                        <span>{t('common.logout')}</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto p-8 bg-[#111116]">
                {children}
            </main>
        </div>
    );
}

function NavItem({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
    return (
        <Link
            href={href}
            className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm font-medium ${active
                ? "bg-violet-600/10 text-violet-400 border border-violet-600/20"
                : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
        >
            {icon}
            <span>{label}</span>
        </Link>
    );
}

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="mb-2">
            <h3 className="px-3 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-4 first:mt-0">
                {title}
            </h3>
            <div className="space-y-1">
                {children}
            </div>
        </div>
    );
}


