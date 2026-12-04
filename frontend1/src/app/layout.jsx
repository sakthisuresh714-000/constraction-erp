import './globals.css';
import { Hanken_Grotesk, Newsreader } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';

// Serif for titles and big numbers, clean grotesk for everything you read and click
const display = Newsreader({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata = { title: 'Construction ERP', description: 'Construction company management system' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
