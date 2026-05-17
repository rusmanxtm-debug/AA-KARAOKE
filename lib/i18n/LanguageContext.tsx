"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations, Locale } from './locales';

interface LanguageContextType {
    language: Locale;
    setLanguage: (lang: Locale) => void;
    t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguage] = useState<Locale>('id');

    useEffect(() => {
        const savedLang = localStorage.getItem('app_language') as Locale;
        if (savedLang && (savedLang === 'id' || savedLang === 'en')) {
            setLanguage(savedLang);
        }
    }, []);

    const handleSetLanguage = (lang: Locale) => {
        setLanguage(lang);
        localStorage.setItem('app_language', lang);
    };

    const t = (path: string): string => {
        const keys = path.split('.');
        let current: any = translations[language];

        for (const key of keys) {
            if (current[key] === undefined) {
                console.warn(`Translation missing for key: ${path} in language: ${language}`);
                // Fallback to ID or Key
                // Try fallback to ID dictionary if current is EN but missing
                if (language !== 'id') {
                    let fallbackCurrent: any = translations['id'];
                    let foundFallback = true;
                    for (const fKey of keys) {
                        if (fallbackCurrent[fKey] === undefined) {
                            foundFallback = false;
                            break;
                        }
                        fallbackCurrent = fallbackCurrent[fKey];
                    }
                    if (foundFallback) return fallbackCurrent;
                }
                return path;
            }
            current = current[key];
        }

        return current as string;
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
