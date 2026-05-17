"use client";

import { useState, useEffect } from "react";
import { browseServerDirectory } from "@/app/actions/storage";
import { Folder, FolderOpen, ChevronUp, Check, Loader2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";

interface DirectoryPickerProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (path: string) => void;
    initialPath?: string;
}

export default function DirectoryPicker({ isOpen, onClose, onSelect, initialPath }: DirectoryPickerProps) {
    const [currentPath, setCurrentPath] = useState(initialPath || "/");
    const [directories, setDirectories] = useState<string[]>([]);
    const [parentPath, setParentPath] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (isOpen) {
            loadDirectory(initialPath || "/");
        }
    }, [isOpen, initialPath]);

    const loadDirectory = async (path: string) => {
        setLoading(true);
        setError("");
        try {
            const result = await browseServerDirectory(path);
            if (result.error) {
                setError(result.error);
                // Fallback to root if current path is invalid
                if (path !== "/") loadDirectory("/");
            } else {
                setCurrentPath(result.currentPath || "/");
                setDirectories(result.directories || []);
                setParentPath(result.parentPath || null);
            }
        } catch (e) {
            setError("Failed to load directory");
        } finally {
            setLoading(false);
        }
    };

    const handleNavigate = (dirName: string) => {
        // Construct path - handle Windows vs Linux separators if needed, 
        // but robust implementation relies on server action logic usually.
        // For simplicity assuming standard slash since we are on Linux mostly for this user
        const separator = currentPath.endsWith('/') ? '' : '/';
        loadDirectory(`${currentPath}${separator}${dirName}`);
    };

    const handleGoUp = () => {
        if (parentPath) loadDirectory(parentPath);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Select Folder">
            <div className="flex flex-col h-[400px]">
                {/* Header: Current Path */}
                <div className="bg-black/20 p-3 rounded-t-lg border-b border-white/10 flex items-center gap-2">
                    <FolderOpen size={18} className="text-violet-400 shrink-0" />
                    <div className="font-mono text-xs text-white truncate flex-1" title={currentPath}>
                        {currentPath}
                    </div>
                </div>

                {/* Body: Directory List */}
                <div className="flex-1 overflow-y-auto bg-[#111116] border border-white/5 p-2 space-y-1">
                    {loading ? (
                        <div className="flex justify-center items-center h-full text-gray-500 gap-2">
                            <Loader2 className="animate-spin" size={20} /> Loading...
                        </div>
                    ) : error ? (
                        <div className="flex justify-center items-center h-full text-red-500 text-sm p-4 text-center">
                            {error}
                        </div>
                    ) : (
                        <>
                            {parentPath && (
                                <button
                                    onClick={handleGoUp}
                                    className="w-full flex items-center gap-3 p-2 hover:bg-white/5 rounded text-left text-gray-400 hover:text-white transition-colors"
                                >
                                    <ChevronUp size={18} />
                                    <span className="text-sm font-bold">.. (Parent Directory)</span>
                                </button>
                            )}

                            {directories.length === 0 ? (
                                <div className="text-gray-500 text-sm text-center py-8 italic">Empty directory</div>
                            ) : (
                                directories.map((dir) => (
                                    <button
                                        key={dir}
                                        onClick={() => handleNavigate(dir)}
                                        className="w-full flex items-center gap-3 p-2 hover:bg-white/5 rounded text-left text-gray-300 hover:text-white transition-colors group"
                                    >
                                        <Folder size={18} className="text-blue-500/50 group-hover:text-blue-400" />
                                        <span className="text-sm truncate">{dir}</span>
                                    </button>
                                ))
                            )}
                        </>
                    )}
                </div>

                {/* Footer: Actions */}
                <div className="p-4 border-t border-white/10 flex justify-end gap-3 bg-[#1a1a20] rounded-b-lg">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-bold text-gray-400 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onSelect(currentPath)}
                        className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-sm font-bold flex items-center gap-2"
                        disabled={loading}
                    >
                        <Check size={16} /> Select Current Folder
                    </button>
                </div>
            </div>
        </Modal>
    );
}
