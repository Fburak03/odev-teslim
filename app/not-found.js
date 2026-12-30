import Link from 'next/link';
import Icon from '@/components/Icon';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';

export const metadata = {
  title: 'Sayfa bulunamadı',
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="teacher-main">
        <div className="container dashboard">
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="alert" size={30} />
            </span>
            <p className="eyebrow">404</p>
            <h2>Aradığın sayfa bulunamadı</h2>
            <p>Adres hatalı olabilir ya da sayfa taşınmış olabilir.</p>
            <Link className="btn btn-primary" href="/">
              Ana sayfaya dön
              <Icon name="arrow-right" size={18} />
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
