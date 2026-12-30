import Link from 'next/link';

export default function Brand({ href = '/' }) {
  return (
    <Link className="brand" href={href} aria-label="Ödev Kutusu ana sayfa">
      <img className="brand-mark" src="/favicon.svg" width="44" height="44" alt="" />
      <span className="brand-copy">
        <strong>Ödev Kutusu</strong>
        <span>Fotoğraf, PDF veya bağlantı</span>
      </span>
    </Link>
  );
}
