import Link from 'next/link';

export default function Home() {
  return (
    <>
      <section>
        <h1>Solar and power systems</h1>
        <p><a href="#services">See our services</a></p>
      </section>
      <section id="services">
        <h2>Services</h2>
        <p>Design, installation and maintenance.</p>
        <p><Link href="/en/projects/">Our projects</Link></p>
      </section>
      <section>
        <h2>Contact</h2>
        <p><Link href="/en/contact/">Get a quote</Link></p>
      </section>
    </>
  );
}
