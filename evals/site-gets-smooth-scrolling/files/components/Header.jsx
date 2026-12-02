'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from './ui/sheet';

const LINKS = [
  ['/en/', 'Home'],
  ['/en/projects/', 'Projects'],
  ['/en/about/', 'About'],
  ['/en/contact/', 'Contact'],
];

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="header">
      <Link href="/en/">Company</Link>
      <nav>
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href}>{label}</Link>
        ))}
      </nav>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button className="menu-button" aria-label="Menu">☰</button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle>Menu</SheetTitle>
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>
          ))}
        </SheetContent>
      </Sheet>
    </header>
  );
}
