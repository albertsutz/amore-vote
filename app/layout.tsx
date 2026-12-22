import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Amore Vote',
  description: 'Coordinator election voting for Amore Dio',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <header className="site-header">
            <Link href="/" className="brand">
              Amore Vote
            </Link>
            <nav className="nav">
              <Link href="/">Vote</Link>
              <Link href="/results">Results</Link>
              <Link href="/admin">Admin</Link>
            </nav>
          </header>
          {children}
          <footer className="site-footer">Amore Dio · Coordinator Election</footer>
        </div>
      </body>
    </html>
  );
}
