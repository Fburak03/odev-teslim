import Link from 'next/link';
import Brand from './Brand';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Brand />
        <p>Öğren, üret, paylaş.</p>
        <div className="footer-links">
          <Link href="/#gonder">Ödev gönder</Link>
          <Link href="/ogretmen">Öğretmen girişi</Link>
        </div>
      </div>
    </footer>
  );
}
