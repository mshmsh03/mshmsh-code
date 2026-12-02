import './globals.css';
import Header from '../components/Header';

export const metadata = { title: 'Company' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
