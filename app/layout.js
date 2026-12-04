import './globals.css';
import Sfx from '../components/Sfx';

export const metadata = { title: 'Sambung Lirik', description: 'Party game tebak lanjutan lirik lagu, 2-16 pemain' };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#eef2fa' };

export default function Layout({ children }) {
  return (
    <html lang="id">
      <body>
        {children}
        <Sfx />
      </body>
    </html>
  );
}
