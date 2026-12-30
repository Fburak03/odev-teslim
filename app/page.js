import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import StudentForm from '@/components/StudentForm';
import Icon from '@/components/Icon';
import { CLASSES, LIMITS } from '@/lib/constants';

const HERO_POINTS = [
  'Fotoğraf, PDF veya bağlantı',
  'Tek formda hızlı teslim',
  'Anında teslim numarası',
];

const HOW_STEPS = [
  {
    number: '01',
    icon: 'user',
    title: 'Bilgilerini gir',
    text: 'Adını, soyadını ve sınıfını seç. Ödev konusunu kısaca yaz.',
  },
  {
    number: '02',
    icon: 'paperclip',
    title: 'Ödevini ekle',
    text: 'Defter fotoğrafını, PDF’ini ya da çalışmanın bağlantısını ekle.',
  },
  {
    number: '03',
    icon: 'file-check',
    title: 'Teslim numaranı al',
    text: 'Gönderimin tamamlanınca ekranda çıkan numarayı sakla.',
  },
];

export default function HomePage() {
  return (
    <>
      <a className="skip-link" href="#gonder">
        İçeriğe geç
      </a>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Ödevini teslim etmenin kolay yolu
              </p>
              <h1>
                Ödevini gönder,
                <br />
                <span className="highlight">gerisini bana bırak.</span>
              </h1>
              <p className="hero-lead">
                Defterinin fotoğrafını çek, PDF’ini yükle ya da projenin bağlantısını paylaş.
                Ödevini birkaç adımda güvenle teslim et.
              </p>
              <ul className="hero-points" aria-label="Teslim avantajları">
                {HERO_POINTS.map((point) => (
                  <li key={point}>
                    <Icon name="check-circle" size={18} />
                    {point}
                  </li>
                ))}
              </ul>
              <a className="btn btn-primary btn-hero" href="#gonder">
                Ödeve başla
                <Icon name="arrow-down" size={19} />
              </a>
            </div>
            <div className="hero-art" aria-hidden="true">
              <img src="/hero-art.svg" alt="" width="560" height="500" />
            </div>
          </div>
        </section>

        <section className="classes-strip" aria-label="Desteklenen sınıflar">
          <div className="container classes-strip-inner">
            <span className="strip-label">Sınıfını bul</span>
            <div className="class-pills" aria-label="Sınıflar">
              {CLASSES.map((className) => (
                <span className="class-pill" key={className}>
                  {className}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section id="gonder" className="submit-section" tabIndex={-1}>
          <div className="container">
            <div className="section-heading section-heading-center">
              <p className="eyebrow">Teslim formu</p>
              <h2>Ödevini birkaç adımda tamamla</h2>
              <p>Formu doldur, dosyalarını ekle ve gönder. Yıldızlı alanlar zorunludur.</p>
            </div>

            <div className="submit-layout">
              <StudentForm />

              <aside className="side-panel" aria-label="Teslim bilgileri">
                <div className="note-card">
                  <span className="tape" aria-hidden="true" />
                  <h2>Teslim öncesi kontrol</h2>
                  <ul className="check-list">
                    <li>
                      <Icon name="check" size={17} />
                      Adın ve soyadın doğru yazılmış mı?
                    </li>
                    <li>
                      <Icon name="check" size={17} />
                      Doğru sınıfı seçtin mi?
                    </li>
                    <li>
                      <Icon name="check" size={17} />
                      Dosyaların açılabiliyor mu?
                    </li>
                    <li>
                      <Icon name="check" size={17} />
                      Bağlantın herkes tarafından açılabiliyor mu?
                    </li>
                  </ul>
                </div>

                <div className="info-card">
                  <h2>Neler gönderebilirsin?</h2>
                  <div className="type-list">
                    <div className="type-row">
                      <span className="type-icon type-icon-photo">
                        <Icon name="image" size={22} />
                      </span>
                      <div>
                        <strong>Fotoğraf</strong>
                        <span>JPG, PNG, WEBP, GIF, HEIC</span>
                      </div>
                    </div>
                    <div className="type-row">
                      <span className="type-icon type-icon-pdf">
                        <Icon name="file-text" size={22} />
                      </span>
                      <div>
                        <strong>PDF belgesi</strong>
                        <span>Ödevini PDF olarak yükle</span>
                      </div>
                    </div>
                    <div className="type-row">
                      <span className="type-icon type-icon-link">
                        <Icon name="link" size={22} />
                      </span>
                      <div>
                        <strong>Bağlantı</strong>
                        <span>Projenin web adresini paylaş</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="limit-card">
                  <span className="limit-icon">
                    <Icon name="upload-cloud" size={22} />
                  </span>
                  <div>
                    <strong>Yükleme sınırları</strong>
                    <p>
                      En fazla {LIMITS.maxFiles} dosya · Dosya başına {LIMITS.maxFileSizeMB} MB · Toplam{' '}
                      {LIMITS.maxTotalSizeMB} MB
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="how-section" aria-labelledby="nasil-calisir">
          <div className="container">
            <div className="section-heading section-heading-center section-heading-light">
              <p className="eyebrow">Çok kolay</p>
              <h2 id="nasil-calisir">Üç adımda teslim</h2>
            </div>
            <div className="how-grid">
              {HOW_STEPS.map((step) => (
                <article className="how-card" key={step.number}>
                  <div className="how-card-top">
                    <span className="how-icon">
                      <Icon name={step.icon} size={25} />
                    </span>
                    <span className="how-number">{step.number}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
