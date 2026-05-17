"use server";

import prisma from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

// Midtrans API Configuration
const MIDTRANS_SANDBOX_URL = "https://api.sandbox.midtrans.com/v2/charge";
const MIDTRANS_PRODUCTION_URL = "https://api.midtrans.com/v2/charge";

interface MidtransQRISResponse {
    status_code: string;
    status_message: string;
    transaction_id: string;
    order_id: string;
    merchant_id: string;
    gross_amount: string;
    payment_type: string;
    transaction_time: string;
    transaction_status: string;
    actions?: Array<{
        name: string;
        method: string;
        url: string;
    }>;
    qr_string?: string;
}

export async function generateQRIS(amount: number, orderId?: string): Promise<{
    success: boolean;
    qrString?: string;
    qrImageUrl?: string;
    transactionId?: string;
    orderId?: string;
    expiryTime?: string;
    message?: string;
}> {
    try {
        // Get settings from database using global helper
        const settingsMap = await getSettings('midtrans_merchant_id', 'midtrans_server_key', 'midtrans_env', 'storeName');

        const serverKey = settingsMap.midtrans_server_key;
        const merchantId = settingsMap.midtrans_merchant_id;
        const isProduction = settingsMap.midtrans_env === 'production';
        const storeName = settingsMap.storeName || 'AA Karaoke';

        if (!serverKey) {
            return { success: false, message: "Midtrans Server Key belum dikonfigurasi. Silakan setting di Admin > Settings > Integrations." };
        }

        // Generate unique order ID
        const uniqueOrderId = orderId || `QRIS-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

        // Create Basic Auth header
        const authString = Buffer.from(`${serverKey}:`).toString('base64');

        // Midtrans QRIS Charge Request
        const requestBody = {
            payment_type: "qris",
            transaction_details: {
                order_id: uniqueOrderId,
                gross_amount: Math.round(amount)
            },
            qris: {
                acquirer: "gopay"
            },
            item_details: [
                {
                    id: "PAYMENT",
                    price: Math.round(amount),
                    quantity: 1,
                    name: `Payment at ${storeName}`
                }
            ],
            customer_details: {
                first_name: "Customer",
                email: "customer@example.com"
            }
        };

        const apiUrl = isProduction ? MIDTRANS_PRODUCTION_URL : MIDTRANS_SANDBOX_URL;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Basic ${authString}`
            },
            body: JSON.stringify(requestBody)
        });

        const data: MidtransQRISResponse = await response.json();

        if (data.status_code === "201" || data.status_code === "200") {
            const qrAction = data.actions?.find(a => a.name === "generate-qr-code");
            const qrString = data.qr_string;

            return {
                success: true,
                qrString: qrString,
                qrImageUrl: qrAction?.url,
                transactionId: data.transaction_id,
                orderId: data.order_id,
                expiryTime: data.transaction_time
            };
        } else {
            console.error("Midtrans QRIS Error:", data);
            return {
                success: false,
                message: data.status_message || "Gagal generate QRIS"
            };
        }
    } catch (error: any) {
        console.error("QRIS Generation Error:", error);
        return {
            success: false,
            message: error.message || "Terjadi kesalahan saat generate QRIS"
        };
    }
}

// Check QRIS Payment Status
export async function checkQRISStatus(orderId: string): Promise<{
    success: boolean;
    status?: 'pending' | 'settlement' | 'expire' | 'cancel' | 'deny';
    transactionId?: string;
    message?: string;
}> {
    try {
        // Get settings using global helper
        const settingsMap = await getSettings('midtrans_server_key', 'midtrans_env');

        const serverKey = settingsMap.midtrans_server_key;
        const isProduction = settingsMap.midtrans_env === 'production';

        if (!serverKey) {
            return { success: false, message: "Midtrans Server Key not configured" };
        }

        const authString = Buffer.from(`${serverKey}:`).toString('base64');
        const baseUrl = isProduction
            ? "https://api.midtrans.com/v2"
            : "https://api.sandbox.midtrans.com/v2";

        const response = await fetch(`${baseUrl}/${orderId}/status`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Authorization': `Basic ${authString}`
            }
        });

        const data = await response.json();

        if (data.status_code === "200" || data.status_code === "201") {
            return {
                success: true,
                status: data.transaction_status as any,
                transactionId: data.transaction_id
            };
        } else {
            return {
                success: false,
                message: data.status_message || "Failed to check status"
            };
        }
    } catch (error: any) {
        console.error("QRIS Status Check Error:", error);
        return {
            success: false,
            message: error.message || "Error checking QRIS status"
        };
    }
}
