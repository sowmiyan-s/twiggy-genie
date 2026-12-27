import type { Metadata, Viewport } from 'next';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://twiggy-ai.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Twiggy Genie — Smart AI Food Ordering',
    template: '%s · Twiggy Genie',
  },
  description:
    'Order food safely across 6 Indian cities with personalized dietary care, AI chat ordering, and live delivery tracking.',
  applicationName: 'Twiggy Genie',
  keywords: [
    'Twiggy Genie',
    'AI food ordering',
    'food delivery',
    'dietary care',
    'Jain food',
    'Bengaluru',
    'Mumbai',
    'Delhi',
    'Hyderabad',
    'Chennai',
    'Pune',
  ],
  openGraph: {
    type: 'website',
    siteName: 'Twiggy Genie',
    title: 'Twiggy Genie — Smart AI Food Ordering',
    description:
      'Bold flavours, delivered fresh. Order food safely across 6 Indian cities with personalized dietary care and live delivery tracking.',
    url: '/',
    images: [
      {
        url: '/login-bg.jpg',
        width: 1676,
        height: 939,
        alt: 'Twiggy Genie — Bold flavours, delivered fresh.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Twiggy Genie — Smart AI Food Ordering',
    description:
      'Bold flavours, delivered fresh. Order across 6 Indian cities with personalized dietary care and live tracking.',
    images: ['/login-bg.jpg'],
  },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: '#FF2E43',
  width: 'device-width',
  initialScale: 1,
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
