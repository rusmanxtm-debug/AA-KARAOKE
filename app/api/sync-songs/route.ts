import { NextResponse } from 'next/server';
import { verifySongFiles } from '@/app/actions/songs';

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization');
        // Simple auth to prevent public triggering
        if (auth !== `Bearer ${process.env.CRON_SECRET || 'local-cron-secret'}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        
        const result = await verifySongFiles();
        return NextResponse.json(result);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
