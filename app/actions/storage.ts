"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import fs from "fs";
import path from "path";

// --- Storage Location Management ---

export async function getStorageLocations() {
    return await prisma.storageLocation.findMany({
        orderBy: { name: 'asc' }
    });
}

export async function addStorageLocation(name: string, folderPath: string) {
    // Validate path exists
    if (!fs.existsSync(folderPath)) {
        throw new Error("Path does not exist on server");
    }

    await prisma.storageLocation.create({
        data: {
            name,
            path: folderPath,
            isOnline: true
        }
    });
    revalidatePath("/admin/songs");
}

export async function toggleStorageLocation(id: number) {
    const loc = await prisma.storageLocation.findUnique({ where: { id } });
    if (loc) {
        await prisma.storageLocation.update({
            where: { id },
            data: { isOnline: !loc.isOnline }
        });
        revalidatePath("/admin/songs");
    }
}

export async function deleteStorageLocation(id: number) {
    await prisma.storageLocation.delete({ where: { id } });
    revalidatePath("/admin/songs");
}

// --- Scanner Logic ---

const ALLOWED_EXTS = ['.mp4', '.mkv', '.avi', '.mpg', '.mpeg', '.dat'];

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []) {
    try {
        const files = fs.readdirSync(dirPath);

        files.forEach(function (file) {
            const fullPath = path.join(dirPath, file);
            if (fs.statSync(fullPath).isDirectory()) {
                arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
            } else {
                if (ALLOWED_EXTS.includes(path.extname(fullPath).toLowerCase())) {
                    arrayOfFiles.push(fullPath);
                }
            }
        });
    } catch (e) {
        console.error(`Error scanning directory ${dirPath}:`, e);
    }
    return arrayOfFiles;
}

export async function scanLibrary(mode: "artist-title" | "title-artist" = "artist-title") {
    console.log(`[Scanner] Starting library scan in ${mode} mode...`);

    // 1. Get all online locations
    const locations = await prisma.storageLocation.findMany({
        where: { isOnline: true }
    });

    let addedCount = 0;
    let errorCount = 0;

    for (const loc of locations) {
        console.log(`[Scanner] Scanning location: ${loc.path}`);
        if (!fs.existsSync(loc.path)) {
            console.error(`[Scanner] Path not found: ${loc.path}`);
            continue;
        }

        const files = getAllFiles(loc.path);

        for (const fullPath of files) {
            try {
                // Check if already exists by filePath AND locationId
                // We store relative path from the location root to keep it portable?
                // OR we store relative path if we want.
                // For simplicity, let's store the fullPath in fileUrl (legacy) and relative in filePath

                const relativePath = path.relative(loc.path, fullPath);

                // Check DB
                const existing = await prisma.song.findFirst({
                    where: {
                        locationId: loc.id,
                        filePath: relativePath
                    }
                });

                if (existing) continue; // Skip if exists

                // Parse Metadata: "Artist - Title.ext"
                const filename = path.basename(fullPath, path.extname(fullPath));
                let artist = "Unknown";
                let title = filename;

                if (filename.includes(" - ")) {
                    const parts = filename.split(" - ");
                    if (mode === "artist-title") {
                        artist = parts[0].trim();
                        title = parts.slice(1).join(" - ").trim();
                    } else {
                        title = parts[0].trim();
                        artist = parts.slice(1).join(" - ").trim();
                    }
                }

                // Add to DB
                await prisma.song.create({
                    data: {
                        title: title,
                        artist: artist,
                        fileUrl: fullPath, // Absolute path for playback
                        filePath: relativePath,
                        locationId: loc.id,
                        language: "ID", // Default
                        active: true
                    }
                });
                addedCount++;

            } catch (err) {
                console.error(`[Scanner] Error processing ${fullPath}:`, err);
                errorCount++;
            }
        }
    }

    revalidatePath("/admin/songs");
    return { success: true, added: addedCount, errors: errorCount };
}

// --- Directory Browser ---

export async function browseServerDirectory(currentPath: string) {
    try {
        const platformRoot = process.platform === 'win32' ? 'C:\\' : '/';
        const searchPath = currentPath || platformRoot; // Default to root

        if (!fs.existsSync(searchPath)) {
            return { error: "Path does not exist", currentPath: searchPath, directories: [] };
        }

        const entries = fs.readdirSync(searchPath, { withFileTypes: true });

        const directories = entries
            .filter(entry => entry.isDirectory() && !entry.name.startsWith('.')) // Hide hidden folders
            .map(entry => entry.name)
            .sort();

        // Determine parent path
        const parentPath = path.dirname(searchPath);

        return {
            currentPath: searchPath,
            directories,
            parentPath: parentPath !== searchPath ? parentPath : null
        };
    } catch (e: any) {
        return { error: e.message || "Failed to read directory", currentPath, directories: [] };
    }
}
