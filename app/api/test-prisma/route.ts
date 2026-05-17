import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
    const config = (prisma as any)._engineConfig;
    const inlineSchema = config?.inlineSchema || '';
    const hasBillingType = inlineSchema.includes('billingType');
    
    return NextResponse.json({
        enginePath: config?.engineWasm?.path || config?.prismaPath || 'unknown',
        hasBillingType,
        clientVersion: config?.clientVersion,
        cwd: process.cwd(),
        datamodelPath: config?.datamodelPath
    });
}
