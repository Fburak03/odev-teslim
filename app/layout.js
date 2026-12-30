import './globals.css';

export const metadata = {
  title: {
    default: 'Ödev Kutusu | Ödevini gönder',
    template: '%s | Ödev Kutusu',
  },
  description:
    'Fotoğraf, PDF veya bağlantı ile ödevini birkaç adımda öğretmenine teslim et. 5-A, 5-B, 6-A, 6-B, 7-A, 9-A, 9-B, 10-A ve 10-B sınıfları için ödev teslim sitesi.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#673DE6',
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
