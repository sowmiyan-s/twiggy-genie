import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Twiggy Genie — Smart Food Ordering',
  description:
    'Order food safely across 6 Indian cities with personalized dietary care and live delivery tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-[var(--bg-app)] text-[var(--text-primary)] antialiased">
        {children}
      </body>
    </html>
  );
}
