"use client";
import { useTheme } from './ThemeProvider';
import { useEffect, useState } from 'react';
import { Moon, Sun, Search } from 'lucide-react';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const icon = theme === 'dark' ? (
    <Sun className="h-5 w-5 text-yellow-500" />
  ) : (
    <Moon className="h-5 w-5 text-gray-800" />
  );
  return (
    <button
      type="button"
      aria-label="Toggle theme"
      onClick={toggle}
      className="group rounded-full border border-transparent bg-white/70 backdrop-blur text-gray-700 shadow hover:bg-white/90 dark:text-gray-200 dark:bg-gray-800/70 dark:hover:bg-gray-800/90 transition p-2"
    >
      {mounted ? icon : <div className="h-5 w-5" />}
    </button>
  );
}
