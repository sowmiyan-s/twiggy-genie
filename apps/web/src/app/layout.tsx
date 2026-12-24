import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/lib/theme';

export const metadata: Metadata = {
  title: 'Twiggy Genie — Smart Food Ordering',
  description: 'Order food safely across 6 Indian cities with personalized dietary care and live delivery tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="swiggy">
      <body className="bg-[var(--bg-app,#FAF8F5)] text-[var(--text-primary,#18181B)] antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
