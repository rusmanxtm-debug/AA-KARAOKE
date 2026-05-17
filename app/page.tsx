"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Monitor, Smartphone, ClipboardList, LayoutDashboard, Utensils, Pin, PinOff, RotateCcw } from "lucide-react";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [defaultPath, setDefaultPath] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const savedPath = localStorage.getItem("default_interface");
    const bypass = searchParams.get("select") === "true";

    if (savedPath && !bypass) {
      router.push(savedPath);
    } else {
      setDefaultPath(savedPath);
    }
  }, [router, searchParams]);

  const handleSetDefault = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (localStorage.getItem("default_interface") === path) {
      localStorage.removeItem("default_interface");
      setDefaultPath(null);
    } else {
      localStorage.setItem("default_interface", path);
      setDefaultPath(path);
      alert(`Default set to this interface. Next time you open this page, you will be redirected automatically.`);
    }
  };

  const clearDefault = () => {
    localStorage.removeItem("default_interface");
    setDefaultPath(null);
    alert("Default interface cleared.");
  };

  if (!isMounted) return null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0f] text-white p-4">
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold bg-gradient-to-r from-violet-500 to-fuchsia-500 bg-clip-text text-transparent mb-4">
          AA Karaoke System
        </h1>
        <p className="text-gray-400">Select an interface to proceed</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-5xl">
        {[
          {
            href: "/kasir",
            icon: Monitor,
            title: "Kasir / POS",
            desc: "Manage rooms, billing, and orders",
            color: "text-violet-400",
            hoverBorder: "hover:border-violet-500/50",
            hoverShadow: "hover:shadow-[0_0_30px_-5px_rgba(139,92,246,0.3)]"
          },
          {
            href: "/live-view",
            icon: LayoutDashboard,
            title: "Live View",
            desc: "Real-time room monitoring & status",
            color: "text-cyan-400",
            hoverBorder: "hover:border-cyan-500/50",
            hoverShadow: "hover:shadow-[0_0_30px_-5px_rgba(6,182,212,0.3)]"
          },
          {
            href: "/controller",
            icon: Smartphone,
            title: "Controller",
            desc: "Remote karaoke control & song search",
            color: "text-pink-400",
            hoverBorder: "hover:border-pink-500/50",
            hoverShadow: "hover:shadow-[0_0_30px_-5px_rgba(236,72,153,0.3)]"
          },
          {
            href: "/station",
            icon: ClipboardList,
            title: "Station Order",
            desc: "Waiter / Staff order entry interface",
            color: "text-orange-400",
            hoverBorder: "hover:border-orange-500/50",
            hoverShadow: "hover:shadow-[0_0_30px_-5px_rgba(249,115,22,0.3)]"
          },
          {
            href: "/dapur",
            icon: Utensils,
            title: "Dapur / Kitchen",
            desc: "Manage food & drink orders",
            color: "text-emerald-400",
            hoverBorder: "hover:border-emerald-500/50",
            hoverShadow: "hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.3)]"
          }
        ].map((item) => (
          <div key={item.href} className="relative group">
            <Link href={item.href}>
              <div className={`h-64 border border-white/10 rounded-2xl bg-white/5 p-6 hover:bg-white/10 transition-all cursor-pointer flex flex-col items-center justify-center gap-4 ${item.hoverBorder} ${item.hoverShadow} ${defaultPath === item.href ? 'border-violet-500 ring-1 ring-violet-500/50' : ''}`}>
                <item.icon className={`w-16 h-16 ${item.color} group-hover:scale-110 transition-transform`} />
                <h2 className="text-2xl font-bold">{item.title}</h2>
                <p className="text-sm text-gray-500 text-center">{item.desc}</p>
              </div>
            </Link>
            <button
              onClick={(e) => handleSetDefault(e, item.href)}
              className={`absolute top-4 right-4 p-2 rounded-lg transition-all ${defaultPath === item.href ? 'bg-violet-600 text-white' : 'bg-white/5 text-gray-500 hover:bg-white/10 hover:text-white'}`}
              title={defaultPath === item.href ? "Unset as Default" : "Set as Default for this device"}
            >
              {defaultPath === item.href ? <PinOff size={18} /> : <Pin size={18} />}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-center gap-4">
        {defaultPath && (
          <button
            onClick={clearDefault}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-sm font-bold transition-all border border-red-500/20"
          >
            <RotateCcw size={16} /> Reset Default Interface
          </button>
        )}
        <div className="text-gray-600 text-xs">
          &copy; {new Date().getFullYear()} AA Karaoke System. All rights reserved.
        </div>
      </div>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white">
        <div className="animate-pulse">Loading System...</div>
      </div>
    }>
      <HomeContent />
    </Suspense>
  );
}
