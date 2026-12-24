import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Twiggy Genie — Smart Food Ordering',
  description: 'Order food safely across 6 Indian cities with personalized dietary care and live delivery tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F8F7F4] text-[#18181B] antialiased">{children}</body>
    </html>
  );
}
