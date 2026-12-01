import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DentalStock - Sistem Manajemen Inventaris Alat & Bahan Kesehatan Gigi',
  description:
    'Sistem informasi manajemen inventaris alat dan bahan kesehatan gigi berbasis web yang modern, akurat, dan terintegrasi dengan Supabase.',
  icons: {
    icon: '/icons/dentalstock-logo.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-[#F5F7FB] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
