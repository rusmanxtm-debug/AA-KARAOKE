import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
    const logPath = 'C:\\AA_KARAOKE_DEPLOY\\mega_optimize_progress.json';
    
    if (!fs.existsSync(logPath)) {
        return NextResponse.json({ error: "Optimizer not started yet" }, { status: 404 });
    }

    try {
        const data = fs.readFileSync(logPath, 'utf-8');
        return NextResponse.json(JSON.parse(data));
    } catch (e) {
        return NextResponse.json({ error: "Error reading log" }, { status: 500 });
    }
}
