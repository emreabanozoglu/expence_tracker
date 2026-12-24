import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

import { SettingsProvider } from '@/lib/context/SettingsContext';
import { PaydayProvider } from '@/lib/context/PaydayContext';
import { AuthProvider } from '@/lib/context/AuthContext';
import { ThemeProvider } from '@/lib/context/ThemeContext';
import RecurringTransactionManager from '@/components/RecurringTransactionManager';
import IOSTapFix from '@/components/pwa/IOSTapFix';
import { Toaster } from 'react-hot-toast';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: "Bibudget - Manage Your Finances",
  description: "Track your expenses, visualize spending patterns, and manage your budget effectively with Bibudget.",
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Bibudget',
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('expense-tracker-theme') || localStorage.getItem('theme');
    var theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakartaSans.variable} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <IOSTapFix />
        <AuthProvider>
          <RecurringTransactionManager />
          <SettingsProvider>
            <PaydayProvider>
              <ThemeProvider>
                {children}
                <Toaster
                  position="top-center"
                  containerStyle={{
                    top: 'max(16px, env(safe-area-inset-top, 16px))',
                    left: 16,
                    right: 16,
                    bottom: 'auto',
                    pointerEvents: 'none',
                  }}
                  toastOptions={{
                    style: {
                      background: 'var(--card-bg)',
                      color: 'var(--foreground)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      fontSize: '0.875rem',
                    },
                  }}
                />
              </ThemeProvider>
            </PaydayProvider>
          </SettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
