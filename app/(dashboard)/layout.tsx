"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarDays, ShoppingCart, Users, Settings, LogOut, Clock, UserPlus, Shield, Mic2, Map, AlertTriangle, Monitor } from "lucide-react";
import AlertModal, { AlertType } from "@/components/ui/AlertModal";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher";
import BranchSwitcher from "@/components/BranchSwitcher";
import { useSession, signOut } from "next-auth/react";
import { isShiftOpen } from "@/app/actions/shift";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    return (
        <div className="flex h-screen bg-[#0a0a0f] text-white">
            {/* Sidebar */}
            <aside className="w-64 border-r border-white/10 flex flex-col bg-[#0f0f13]">
                <NavigationContent pathname={pathname} />
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto bg-[#0a0a0f]">
                {children}
            </main>
        </div>
    );
}

function NavigationContent({ pathname }: { pathname: string | null }) {
    const { t } = useLanguage();


    return (
        <>
            <div className="p-6 border-b border-white/10">
                <div className="flex justify-between items-start mb-2">
                    <Link href="/kasir">
                        <h1 className="text-2xl font-bold bg-gradient-to-r from-violet-500 to-fuchsia-500 bg-clip-text text-transparent cursor-pointer hover:opacity-80 transition-opacity">
                            AA Karaoke
                        </h1>
                    </Link>
                    <LanguageSwitcher />
                </div>
                <p className="text-xs text-gray-500">Cashier Portal</p>
            </div>
            <div className="p-4 border-b border-white/10">
                <BranchSwitcher />
            </div>
            <nav className="flex-1 p-4 overflow-y-auto custom-scrollbar">
                <div className="space-y-4">
                    <NavGroup title="Main">
                        <NavItem href="/kasir" icon={<LayoutDashboard size={20} />} label={t('sidebar.dashboard')} active={pathname === "/kasir"} />
                    </NavGroup>
                    
                    <NavGroup title="Transaksi">
                        <NavItem href="/kasir/booking" icon={<CalendarDays size={20} />} label="Bookings" active={pathname?.startsWith("/kasir/booking")} />
                        <NavItem href="/kasir/waitlist" icon={<UserPlus size={20} />} label="Waitlist" active={pathname?.startsWith("/kasir/waitlist")} />
                        <NavItem href="/kasir/orders" icon={<ShoppingCart size={20} />} label="F&B Orders" active={pathname?.startsWith("/kasir/orders")} />
                        <NavItem href="/kasir?piutang=true" icon={<AlertTriangle size={20} />} label="Daftar Piutang" active={pathname === "/kasir" && typeof window !== 'undefined' && window.location.search.includes('piutang=true')} />
                    </NavGroup>

                    <NavGroup title="Operasional">
                        <NavItem href="/kasir/members" icon={<Users size={20} />} label={t('sidebar.members')} active={pathname?.startsWith("/kasir/members")} />
                        <NavItem href="/kasir/pemandu" icon={<Mic2 size={20} />} label="Pemandu Lagu" active={pathname?.startsWith("/kasir/pemandu")} />
                        <NavItem href="/kasir/shift" icon={<Clock size={20} />} label={t('shift.management')} active={pathname?.startsWith("/kasir/shift")} />
                    </NavGroup>
                </div>
            </nav>

            <div className="p-4 border-t border-white/10">
                <NavItem
                    href={pathname === '/kasir' ? "/kasir?settings=true" : "/settings"}
                    icon={<Settings size={20} />}
                    label={t('sidebar.settings')}
                    active={pathname?.startsWith("/settings") || (pathname === '/kasir' && Array.from(new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').keys()).includes('settings'))}
                />
                <LogoutButton />
            </div>
        </>
    );
}



function NavItem({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
    return (
        <Link
            href={href}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${active
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20"
                : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
        >
            {icon}
            <span className="font-medium">{label}</span>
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

function LogoutButton() {
    const { t } = useLanguage();
    const [alertState, setAlertState] = useState<{
        isOpen: boolean;
        type: AlertType;
        title: string;
        description: React.ReactNode;
        onConfirm?: () => void;
    }>({
        isOpen: false,
        type: 'info',
        title: '',
        description: ''
    });

    const performLogout = async () => {
        try {
            await fetch('/api/custom-logout', { cache: 'no-store' });
        } catch (e) {
            console.error("Logout API call failed:", e);
        }
        window.location.href = "/login";
    };

    const handleLogout = async () => {
        try {
            const open = await isShiftOpen();
            if (open) {
                setAlertState({
                    isOpen: true,
                    type: 'warning',
                    title: 'Shift Masih Terbuka!',
                    description: 'Disarankan untuk Tutup Shift sebelum Logout. Apakah Anda tetap ingin Logout paksa?',
                    onConfirm: performLogout
                });
                return;
            }
        } catch (e) {
            console.error("Shift check failed, proceeding:", e);
        }
        performLogout();
    };

    return (
        <>
            <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl w-full transition-colors mt-2 text-left">
                <LogOut size={20} />
                <span className="font-medium">{t('common.logout')}</span>
            </button>

            <AlertModal
                isOpen={alertState.isOpen}
                onClose={() => setAlertState(prev => ({ ...prev, isOpen: false }))}
                type={alertState.type}
                title={alertState.title}
                description={alertState.description}
                onConfirm={alertState.onConfirm}
                confirmText="Logout Paksa"
                cancelText="Batal"
            />
        </>
    );
}

