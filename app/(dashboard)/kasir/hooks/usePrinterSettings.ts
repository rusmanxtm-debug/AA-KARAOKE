"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { updateSettings } from "@/app/actions/settings";
import { handlePrint, type PrintSettings } from "@/app/(dashboard)/kasir/utils/printHandler";
import type { ReceiptData } from "@/types/receipt";

/** Keys that must always come from the server — never from stale localStorage */
const SERVER_AUTH_KEYS = [
    "storeName",
    "storeAddress",
    "storePhone",
    "taxRate",
    "serviceRate",
    "qris_fee_percent",
] as const;

type UsePrinterSettingsOptions = {
    initialSettings: Record<string, string>;
    onSuccess?: (msg: string) => void;
    onError?: (msg: string) => void;
};

export function usePrinterSettings({
    initialSettings,
    onSuccess,
    onError,
}: UsePrinterSettingsOptions) {
    const [printerSettings, setPrinterSettings] = useState<PrintSettings>({});
    const [isPending, startTransition] = useTransition();

    // Merge on mount: server defaults → local device prefs → server-authoritative overrides
    useEffect(() => {
        try {
            const saved = localStorage.getItem("printer_settings");
            const local: Record<string, string> = saved ? JSON.parse(saved) : {};

            const serverOverrides: Record<string, string> = {};
            for (const key of SERVER_AUTH_KEYS) {
                if (initialSettings[key] !== undefined) {
                    serverOverrides[key] = initialSettings[key];
                }
            }

            setPrinterSettings({ ...initialSettings, ...local, ...serverOverrides });
        } catch {
            setPrinterSettings(initialSettings);
        }
    }, [initialSettings]);

    /** Save settings: persist device-only keys locally, all keys to server */
    const saveSettings = useCallback(
        (newSettings: Record<string, string>) => {
            const updated = { ...printerSettings, ...newSettings };
            setPrinterSettings(updated);

            // Only persist device-specific keys to localStorage
            const deviceOnly = Object.fromEntries(
                Object.entries(updated).filter(([k]) => !SERVER_AUTH_KEYS.includes(k as typeof SERVER_AUTH_KEYS[number]))
            );
            try {
                localStorage.setItem("printer_settings", JSON.stringify(deviceOnly));
            } catch { /* ignore storage quota errors */ }

            startTransition(async () => {
                try {
                    await updateSettings(newSettings);
                    onSuccess?.("Printer settings berhasil disimpan.");
                } catch (e: unknown) {
                    const msg = e instanceof Error ? e.message : "Gagal menyimpan settings";
                    onError?.(msg);
                }
            });
        },
        [printerSettings, onSuccess, onError]
    );

    /** Trigger a print job based on current printer settings */
    const print = useCallback(
        async (
            receiptData: ReceiptData,
            htmlContent: string = ""
        ): Promise<{ success: boolean; message?: string }> => {
            const printerType = printerSettings.printer_type || "BROWSER";
            return handlePrint(printerType, receiptData, printerSettings, htmlContent);
        },
        [printerSettings]
    );

    /** Calculate QRIS fee from settings */
    const calculateQrisFee = useCallback(
        (amount: number): number => {
            const pct = parseFloat(printerSettings.qris_fee_percent || "0");
            return Math.round((amount * pct) / 100);
        },
        [printerSettings]
    );

    return {
        printerSettings,
        isPending,
        saveSettings,
        print,
        calculateQrisFee,
    };
}
