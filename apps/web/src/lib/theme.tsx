'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppTheme = 'swiggy' | 'zomato' | 'royal';

export const THEME_OPTIONS: {
  id: AppTheme;
  label: string;
  swatch: string;
  tagline: string;
}[] = [
  { id: 'swiggy', label: 'Saffron Express', swatch: '#FC8019', tagline: 'Swiggy-inspired zest' },
  { id: 'zomato', label: 'Crimson Gold', swatch: '#E23744', tagline: 'Zomato-inspired boldness' },
  { id: 'royal', label: 'Royal Spice', swatch: '#B45309', tagline: 'Warm gourmet amber' },
];

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'swiggy',
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>('swiggy');

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_theme') as AppTheme | null;
    if (saved && (saved === 'swiggy' || saved === 'zomato' || saved === 'royal')) {
      setThemeState(saved);
      document.documentElement.setAttribute('data-theme', saved);
    } else {
      document.documentElement.setAttribute('data-theme', 'swiggy');
    }
  }, []);

  function setTheme(next: AppTheme) {
    setThemeState(next);
    localStorage.setItem('twiggy_theme', next);
    document.documentElement.setAttribute('data-theme', next);
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
