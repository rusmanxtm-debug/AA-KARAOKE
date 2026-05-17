"use client";

import { useState, useEffect, useCallback } from "react";
import { checkQRISStatus } from "@/app/actions/payment";

export type QrisPollingStatus = "PENDING" | "SUCCESS" | "FAILED" | "IDLE";

type UseQrisPollingOptions = {
    /** Called when payment is confirmed (settlement) */
    onSuccess: (orderId: string) => void;
    /** Called when payment expires, is cancelled, or denied */
    onFailed: (reason: string) => void;
    /** Polling interval in ms. Default: 5000 */
    intervalMs?: number;
};

export function useQrisPolling(options: UseQrisPollingOptions) {
    const { onSuccess, onFailed, intervalMs = 5000 } = options;

    const [isPolling, setIsPolling] = useState(false);
    const [orderId, setOrderId] = useState<string>("");
    const [status, setStatus] = useState<QrisPollingStatus>("IDLE");

    const startPolling = useCallback((qrisOrderId: string) => {
        setOrderId(qrisOrderId);
        setStatus("PENDING");
        setIsPolling(true);
    }, []);

    const stopPolling = useCallback(() => {
        setIsPolling(false);
        setStatus("IDLE");
        setOrderId("");
    }, []);

    useEffect(() => {
        if (!isPolling || !orderId || status === "SUCCESS") return;

        const interval = setInterval(async () => {
            try {
                const result = await checkQRISStatus(orderId);
                if (result.success && result.status === "settlement") {
                    clearInterval(interval);
                    setStatus("SUCCESS");
                    setIsPolling(false);
                    onSuccess(orderId);
                } else if (
                    result.success &&
                    (result.status === "expire" || result.status === "cancel" || result.status === "deny")
                ) {
                    clearInterval(interval);
                    setStatus("FAILED");
                    setIsPolling(false);
                    onFailed(result.status ?? "unknown");
                }
            } catch (error) {
                console.error("[useQrisPolling] Polling error:", error);
            }
        }, intervalMs);

        return () => clearInterval(interval);
    }, [isPolling, orderId, status, intervalMs, onSuccess, onFailed]);

    return { isPolling, status, orderId, startPolling, stopPolling };
}
