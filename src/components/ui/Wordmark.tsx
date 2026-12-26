import Link from 'next/link';

/**
 * The Bowa logo (public/bowa-logo.png, from the design canvas). With an `href` it is a link (the
 * shell uses it to go to Orders); without one it is just the picture.
 */
export function Wordmark({ size = 'md', href }: { size?: 'sm' | 'md' | 'lg'; href?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a small fixed local file, nothing to optimise
  // Two pictures, one per theme (the letters are dark in one and light in the other); CSS shows the right one.
  const logo = (
    <>
      <img className="wordmark-light" src="/bowa-logo.png" alt="Bowa" width={427} height={128} />
      <img className="wordmark-dark" src="/bowa-logo-dark.png" alt="Bowa" width={427} height={128} />
    </>
  );
  const className = `wordmark wordmark--${size}`;
  if (href) {
    return (
      <Link href={href} className={className} aria-label="Bowa orders">
        {logo}
      </Link>
    );
  }
  return <span className={className}>{logo}</span>;
}
