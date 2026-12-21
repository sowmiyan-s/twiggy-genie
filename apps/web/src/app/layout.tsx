import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Twiggy Genie — AI Food Ordering over MCP',
  description: 'Order food safely across 6 Indian cities using Genie and MCP.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F8F7F4] text-[#18181B] antialiased">{children}</body>
    </html>
  );
}
