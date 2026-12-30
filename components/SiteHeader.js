import Link from 'next/link';
import Brand from './Brand';
import Icon from './Icon';

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Ana menü">
          <Link className="nav-link" href="/#gonder">
            Ödev gönder
          </Link>
          <Link className="btn btn-outline btn-small" href="/ogretmen">
            Öğretmen girişi
            <Icon name="arrow-right" size={16} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
