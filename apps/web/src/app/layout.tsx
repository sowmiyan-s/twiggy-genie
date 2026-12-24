import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Twiggy Genie — Smart Food Ordering',
  description: 'Order food safely across 6 Indian cities with personalized dietary care and live delivery tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[var(--bg-app,#FAF8F5)] text-[var(--text-primary,#18181B)] antialiased">
        {children}
      </body>
    </html>
  );
}
