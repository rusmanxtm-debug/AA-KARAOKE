"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar } from "lucide-react";

export default function DashboardFilter({ initialDate }: { initialDate: string }) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        const params = new URLSearchParams(searchParams.toString());
        if (val) {
            params.set("date", val);
        } else {
            params.delete("date");
        }
        router.push(`/admin?${params.toString()}`);
    };

    return (
        <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl hover:border-white/20 transition-all">
            <Calendar size={16} className="text-violet-400" />
            <input
                type="date"
                value={initialDate}
                onChange={handleDateChange}
                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                style={{ colorScheme: "dark" }}
            />
        </div>
    );
}
