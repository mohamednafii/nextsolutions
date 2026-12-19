import type { Metadata } from 'next'
import Image from 'next/image'
import './voyage.css'
import { copy, legal, PATH } from '@/content/lp/agence-voyage'
import { absoluteUrl, site } from '@/lib/site'
import { faqJsonLd, serviceJsonLd } from '@/lib/seo'
import { JsonLd } from '@/components/JsonLd'
import { Header } from '@/components/lp/agence-voyage/Header'
import { DemoCarousel } from '@/components/lp/agence-voyage/DemoCarousel'
import { OrderForm } from '@/components/lp/agence-voyage/OrderForm'
import { Faq } from '@/components/lp/agence-voyage/Faq'
import { StickyCta } from '@/components/lp/agence-voyage/StickyCta'
import { Consent } from '@/components/lp/agence-voyage/Consent'
import { MetaEvents } from '@/components/lp/agence-voyage/MetaEvents'
import { Reveal } from '@/components/lp/agence-voyage/Reveal'
import { ArrowRight, Check } from '@/components/lp/agence-voyage/icons'
import { lines } from '@/components/lp/agence-voyage/text'

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { absolute: copy.meta.title },
  description: copy.meta.description,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    type: 'website',
    locale: 'fr_MA',
    siteName: 'NextSolutions Agency',
    title: copy.meta.title,
    description: copy.meta.description,
    url: absoluteUrl(PATH),
  },
  twitter: { card: 'summary', title: copy.meta.title, description: copy.meta.description },
  formatDetection: { telephone: false },
}

const hero = copy.hero
// Hiba + open hand + floating Essaouira site, extracted from « Hiba présente un site flottant à Essaouira.png »
// (background turned to transparency against the hero colour; the notification is rebuilt in HTML).
const HERO_IMG = { src: '/images/lp/agence-voyage/hiba-site.webp', width: 1846, height: 1280 }
const trust = copy.trust
// Portrait cleaned from « Hiba, visage de la confiance.png » (text removed); signature extracted from it, 4×.
const HIBA_IMG = { src: '/images/lp/agence-voyage/hiba-portrait.png', width: 894, height: 887 }
const SIGN_IMG = { src: '/images/lp/agence-voyage/hiba-signature.png', width: 580, height: 332 }

function OrderCta({ label, hero = false }: { label: string; hero?: boolean }) {
  return (
    <a href="#commander" className="lv-btn" data-order-cta={hero ? 'hero' : ''}>
      {label}
      <ArrowRight className="lv-btn__icon" />
    </a>
  )
}

function Eyebrow({ children }: { children: string }) {
  return <p className="lv-eyebrow">{children}</p>
}

export default function AgenceVoyagePage() {
  return (
    <>
      <JsonLd
        data={serviceJsonLd(
          'fr',
          'Création de site web pour agence de voyage',
          copy.meta.description,
          PATH,
          2500,
        )}
      />
      <JsonLd data={faqJsonLd(copy.faq.items.map(([q, a]) => ({ q, a })))} />

      <a href="#contenu" className="lv-skip">
        Aller au contenu
      </a>
      <Header />

      <main id="contenu" tabIndex={-1} className="lv-main">
        {/* ── Hero ── */}
        <section className="lv-hero" aria-labelledby="lv-h1">
          <div className="lv-hero__inner">
            <div className="lv-hero__copy">
              <h1 id="lv-h1" className="lv-h1">
                {hero.headline.l1} <br />
                {hero.headline.l2}
                <span className="lv-mark">
                  {hero.headline.mark}
                  <svg className="lv-mark__line" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <path d="M1.5 30C30 15 66 9.5 98.5 19" fill="none" stroke="currentColor" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                </span>
                {hero.headline.l2end} <br />
                {hero.headline.l3} <br />
                {hero.headline.l4}
              </h1>
              <p className="lv-hero__lead">
                {hero.description.text}
                <span className="lv-blue">{hero.description.blue}</span>{' '}
                <span className="lv-green">{hero.description.green}</span>
              </p>
              <div className="lv-hero__cta">
                <OrderCta label={hero.cta} hero />
              </div>
            </div>
            <div className="lv-hero__visual">
              <Image
                src={HERO_IMG.src}
                width={HERO_IMG.width}
                height={HERO_IMG.height}
                alt={hero.imageAlt}
                preload
                fetchPriority="high"
                sizes="(min-width: 1920px) 1415px, (min-width: 1024px) 74vw, (min-width: 768px) 109vw, 120vw"
              />
              <div className="lv-notif" aria-hidden="true">
                <p className="lv-notif__title">{hero.notification.title}</p>
                <p className="lv-notif__text">
                  {hero.notification.place} <span>· {hero.notification.detail}</span>
                </p>
                <span className="lv-notif__badge">{hero.notification.badge}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Démos ── */}
        <section id="demos" className="lv-section lv-demos" aria-labelledby="lv-demos-h">
          <div className="lv-wrap lv-center">
            <Eyebrow>{copy.demos.eyebrow}</Eyebrow>
            <h2 id="lv-demos-h" className="lv-h2 lv-h2--demos">
              {lines(copy.demos.heading.before)}
              <span className="lv-blue">{copy.demos.heading.blue}</span>
              {lines(copy.demos.heading.after)}
            </h2>
            <p className="lv-intro">{lines(copy.demos.intro)}</p>
          </div>
          <DemoCarousel />
          <div className="lv-wrap lv-center lv-demos__foot">
            <OrderCta label={copy.demos.cta} />
            <p className="lv-note">
              <strong>{copy.demos.note.price}</strong>
              {lines(copy.demos.note.text)}
              <span className="lv-green lv-strong">{copy.demos.note.green}</span>
            </p>
          </div>
        </section>

        {/* ── Inclus ── */}
        <section id="inclus" className="lv-section lv-ruled" aria-labelledby="lv-inc-h">
          <div className="lv-wrap">
            <div className="lv-center">
              <Eyebrow>{copy.included.eyebrow}</Eyebrow>
              <h2 id="lv-inc-h" className="lv-h2 lv-h2--inc">
                {lines(copy.included.heading.before)}
                <span className="lv-blue">{copy.included.heading.blue}</span>
                {copy.included.heading.after}
              </h2>
              <p className="lv-intro">{lines(copy.included.intro)}</p>
            </div>
            <ul className="lv-features">
              {copy.included.items.map(([title, text]) => (
                <li key={title} className="lv-feature">
                  <Check className="lv-check-icon" />
                  <div>
                    <h3 className="lv-feature__title">{title}</h3>
                    <p className="lv-feature__text">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="lv-narrow">
              <div className="lv-panel">
                <h3 className="lv-panel__title">{copy.included.excludedTitle}</h3>
                <p className="lv-panel__text">{lines(copy.included.excludedText)}</p>
              </div>
              <OrderCta label={copy.included.cta} />
            </div>
          </div>
        </section>

        {/* ── Engagements — editorial: Hiba is the visual (portrait asset cleaned from the client's reference) ── */}
        <section id="engagements" className="lv-section lv-ruled lv-eng" aria-labelledby="lv-trust-h">
          <div className="lv-eng__frame">
            <header className="lv-eng__head" data-rv="">
              <Eyebrow>{trust.eyebrow}</Eyebrow>
              <h2 id="lv-trust-h" className="lv-eng__title">
                {trust.heading.line1}
                <br />
                {trust.heading.before}
                <span className="lv-blue">{trust.heading.blue}</span>
              </h2>
            </header>

            <figure className="lv-eng__portrait" data-rv="">
              <div className="lv-eng__photo">
                <Image
                  src={HIBA_IMG.src}
                  width={HIBA_IMG.width}
                  height={HIBA_IMG.height}
                  alt={trust.portraitAlt}
                  sizes="(min-width: 1440px) 690px, (min-width: 1024px) 48vw, (min-width: 768px) 560px, 100vw"
                />
              </div>
              <figcaption className="lv-eng__sign">
                <Image
                  src={SIGN_IMG.src}
                  width={SIGN_IMG.width}
                  height={SIGN_IMG.height}
                  alt={trust.signature.name}
                  className="lv-eng__sign-name"
                  sizes="(min-width: 1024px) 120px, 110px"
                />
                <span className="lv-eng__sign-org">{trust.signature.org}</span>
              </figcaption>
            </figure>

            <div className="lv-eng__body">
              <ul className="lv-eng__list" data-rv="">
                {trust.items.map((item, i) => (
                  <li key={item} style={{ ['--i' as string]: i }}>
                    <Check className="lv-eng__check" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="lv-eng__about" data-rv="">
                <strong>{trust.about.strong}</strong>
                {trust.about.rest}
              </p>
              <div className="lv-eng__cta">
                <OrderCta label={trust.cta} />
              </div>
            </div>
          </div>
          <Reveal sectionId="engagements" />
        </section>

        {/* ── Commande ── */}
        <section id="commander" className="lv-section lv-ruled lv-order" aria-labelledby="lv-order-h">
          <div className="lv-wrap lv-order__grid">
            <div className="lv-order__summary">
              <Eyebrow>{copy.order.eyebrow}</Eyebrow>
              <h2 id="lv-order-h" className="lv-h2 lv-h2--order">
                {lines(copy.order.heading.before)}
                <span className="lv-blue lv-nowrap">{copy.order.heading.blue}</span>
              </h2>
              <p className="lv-intro lv-intro--order">{copy.order.intro}</p>
              <p className="lv-limit">{copy.order.limit}</p>
            </div>
            <div className="lv-order__form">
              <OrderForm />
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="lv-section lv-ruled lv-faqs" aria-labelledby="lv-faq-h">
          <div className="lv-wrap">
            <h2 id="lv-faq-h" className="lv-eyebrow lv-eyebrow--h">
              {copy.faq.heading}
            </h2>
            <Faq />
          </div>
        </section>
      </main>

      <footer className="lv-footer">
        <div className="lv-wrap">
          <div className="lv-footer__top">
            {/* eslint-disable-next-line @next/next/no-img-element -- vector logo */}
            <img src="/brand/nextsolutions-horizontal-reversed.svg" width={147} height={26} alt="NextSolutions Agency" className="lv-footer__logo" loading="lazy" />
            <nav aria-label={copy.footer.nav}>
              <ul className="lv-footer__links">
                <li>
                  <a href={legal.mentions}>{copy.footer.links.legal}</a>
                </li>
                <li>
                  {legal.cgv ? <a href={legal.cgv}>{copy.footer.links.cgv}</a> : <span>{copy.footer.links.cgv}</span>}
                </li>
                <li>
                  <a href={legal.privacy}>{copy.footer.links.privacy}</a>
                </li>
              </ul>
            </nav>
          </div>
          <p className="lv-footer__copy">{copy.footer.copyright}</p>
        </div>
      </footer>

      <StickyCta />
      <Consent />
      <MetaEvents />
    </>
  )
}
