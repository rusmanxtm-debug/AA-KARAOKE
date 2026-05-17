"use client";

import React, { useState, useEffect } from 'react';
import { Plus, Minus, RotateCcw } from 'lucide-react';

interface Denomination {
  value: number;
  label: string;
}

const DENOMINATIONS: Denomination[] = [
  { value: 100000, label: '100.000' },
  { value: 50000, label: '50.000' },
  { value: 20000, label: '20.000' },
  { value: 10000, label: '10.000' },
  { value: 5000, label: '5.000' },
  { value: 2000, label: '2.000' },
  { value: 1000, label: '1.000' },
  { value: 500, label: '500' },
  { value: 200, label: '200' },
  { value: 100, label: '100' },
];

interface DenominationCounterProps {
  onTotalChange: (total: number) => void;
  initialTotal?: number;
}

export default function DenominationCounter({ onTotalChange, initialTotal }: DenominationCounterProps) {
  const [counts, setCounts] = useState<Record<number, number>>(
    DENOMINATIONS.reduce((acc, den) => ({ ...acc, [den.value]: 0 }), {})
  );

  const calculateTotal = (currentCounts: Record<number, number>) => {
    return Object.entries(currentCounts).reduce(
      (acc, [val, count]) => acc + (Number(val) * count),
      0
    );
  };

  const updateCount = (value: number, delta: number) => {
    setCounts(prev => {
      const newCounts = {
        ...prev,
        [value]: Math.max(0, prev[value] + delta)
      };
      onTotalChange(calculateTotal(newCounts));
      return newCounts;
    });
  };

  const reset = () => {
    const newCounts = DENOMINATIONS.reduce((acc, den) => ({ ...acc, [den.value]: 0 }), {});
    setCounts(newCounts);
    onTotalChange(0);
  };

  return (
    <div className="bg-[#1a1a20] border border-white/10 rounded-2xl p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h4 className="text-white font-bold text-sm uppercase tracking-wider flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse"></span>
          Penghitung Uang Fisik
        </h4>
        <button 
          onClick={reset}
          type="button"
          className="text-gray-500 hover:text-white transition-colors flex items-center gap-1 text-xs font-bold"
        >
          <RotateCcw size={14} /> RESET
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {DENOMINATIONS.map((den) => (
          <div 
            key={den.value}
            className="flex items-center justify-between p-3 bg-black/40 border border-white/5 rounded-xl hover:border-white/10 transition-colors group"
          >
            <div className="flex flex-col">
              <span className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Pecahan</span>
              <span className="text-white font-mono font-bold">Rp {den.label}</span>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => updateCount(den.value, -1)}
                className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center hover:bg-red-500/20 active:scale-90 transition-all border border-red-500/20"
              >
                <Minus size={16} />
              </button>
              
              <div className="w-12 text-center">
                <input 
                  type="number"
                  value={counts[den.value] || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 0;
                    const newCounts = { ...counts, [den.value]: Math.max(0, val) };
                    setCounts(newCounts);
                    onTotalChange(calculateTotal(newCounts));
                  }}
                  className="w-full bg-transparent text-center text-white font-bold font-mono focus:outline-none"
                  placeholder="0"
                />
              </div>

              <button
                type="button"
                onClick={() => updateCount(den.value, 1)}
                className="w-8 h-8 rounded-lg bg-green-500/10 text-green-400 flex items-center justify-center hover:bg-green-500/20 active:scale-90 transition-all border border-green-500/20"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-white/10 flex justify-between items-center">
        <span className="text-gray-400 text-sm font-bold uppercase">Total Terhitung:</span>
        <span className="text-2xl font-bold text-green-400 font-mono">
          Rp {calculateTotal(counts).toLocaleString('id-ID')}
        </span>
      </div>
    </div>
  );
}
