const features = [
  {
    number: "01",
    title: "Bilimingni sinab ko‘r",
    description: "Turli mavzulardagi savollarga javob ber va bilimingni tekshir.",
  },
  {
    number: "02",
    title: "Vaqt bilan bellash",
    description: "Har bir savol uchun belgilangan vaqt ichida to‘g‘ri qaror qabul qil.",
  },
  {
    number: "03",
    title: "Natijangni kuzat",
    description: "To‘plagan ballaring va natijalaring orqali o‘sishingni kuzat.",
  },
];

const categories = [
  { icon: "◈", title: "Mantiq", description: "Fikrlash va tahlil" },
  { icon: "⌘", title: "Texnologiya", description: "IT va zamonaviy fanlar" },
  { icon: "◎", title: "Tarix", description: "O‘tmish va sivilizatsiyalar" },
  { icon: "△", title: "Umumiy bilim", description: "Turli yo‘nalishlar" },
];

export default function Home() {
  return (
    <main className="site-shell">
      <aside className="sidebar">
        <a href="#" className="brand">
          <span className="brand-mark">M</span>
          <span>
            <strong>MAFKURA</strong>
            <small>ARENA</small>
          </span>
        </a>

        <div className="side-label">ASOSIY</div>
        <nav className="side-nav">
          <a href="#" className="nav-link active">
            <span>⌂</span> Bosh sahifa
          </a>
          <a href="#bugungi-viktorina" className="nav-link">
            <span>▤</span> Viktorina
          </a>
          <a href="#yonalishlar" className="nav-link">
            <span>◈</span> Yo‘nalishlar
          </a>
          <a href="#imkoniyatlar" className="nav-link">
            <span>◷</span> Natijalar
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-icon">✦</span>
            <strong>Har kuni bir qadam.</strong>
            <p>Bilim — eng yaxshi sarmoya.</p>
          </div>
          <span className="sidebar-version">MAFKURA ARENA · 1.0</span>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Platforma</span>
            <span className="breadcrumb-separator">/</span>
            <strong>Bosh sahifa</strong>
          </div>
          <div className="topbar-right">
            <span className="language-pill">UZ <span>⌄</span></span>
            <a href="/login" className="login-link">Kirish <span>↗</span></a>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="status-dot" /> BILIM MAYDONIGA XUSH KELIBSAN</div>
              <h1>Bilimingni sinovdan<br />o‘tkazishga <span>tayyormisan?</span></h1>
              <p className="welcome-description">
                O‘rgan. Fikrlab ko‘r. O‘zingni sinab ko‘r.
                Har bir savol — yangi imkoniyat.
              </p>
              <div className="welcome-actions">
                <a href="#bugungi-viktorina" className="button-primary">
                  Viktorinalarni ko‘r <span>→</span>
                </a>
                <a href="#imkoniyatlar" className="button-secondary">
                  Platforma haqida
                </a>
              </div>
            </div>

            <div className="hero-art" aria-label="Mafkura Arena bilim ramzi">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-center">
                <span className="art-symbol">M</span>
              </div>
              <span className="art-star star-one">✳</span>
              <span className="art-star star-two">✦</span>
              <span className="art-caption">THINK<br />BEYOND</span>
              <span className="art-index">01 / 30</span>
            </div>
          </section>

          <section className="stats-grid" aria-label="Platforma statistikasi">
            <article className="stat-card">
              <span className="stat-label">JAMI ISHTIROKCHILAR</span>
              <strong>—</strong>
              <span className="stat-foot">Ma’lumot yuklanmoqda</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">JAMI VIKTORINALAR</span>
              <strong>—</strong>
              <span className="stat-foot">Ma’lumot yuklanmoqda</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">BERILGAN SAVOLLAR</span>
              <strong>—</strong>
              <span className="stat-foot">Ma’lumot yuklanmoqda</span>
            </article>
            <article className="stat-card stat-highlight">
              <span className="stat-label">SENING NATIJANG</span>
              <strong>—</strong>
              <span className="stat-foot">Kirishdan so‘ng ko‘rinadi</span>
            </article>
          </section>

          <section className="quiz-section" id="bugungi-viktorina">
            <div className="section-heading">
              <div>
                <span className="eyebrow">BUGUNGI SINOV</span>
                <h2>Viktorinaga tayyormisan?</h2>
              </div>
              <span className="section-index">01 — 03</span>
            </div>

            <div className="quiz-card">
              <div className="quiz-card-content">
                <span className="quiz-tag"><span className="status-dot" /> KUNLIK VIKTORINA</span>
                <h3>Bilim chegarangni<br />kengaytir.</h3>
                <p>
                  30 ta savol. Har bir savol uchun 60 soniya.
                  Biliming va tezkor fikrlashingni namoyish et.
                </p>
                <a href="/login" className="button-light">
                  Ishtirok etish <span>→</span>
                </a>
              </div>
              <div className="quiz-card-visual">
                <div className="quiz-circle">
                  <span className="circle-small">SAVOLLAR</span>
                  <strong>30</strong>
                  <span className="circle-line" />
                  <span className="circle-small">60 SONIYA</span>
                </div>
                <span className="quiz-decoration decoration-a">?</span>
                <span className="quiz-decoration decoration-b">✳</span>
                <span className="quiz-decoration decoration-c">+</span>
              </div>
            </div>
          </section>

          <section className="categories-section" id="yonalishlar">
            <div className="section-heading">
              <div>
                <span className="eyebrow">BILIM YO‘NALISHLARI</span>
                <h2>Qaysi sohada kuchlisan?</h2>
              </div>
              <span className="section-index">02 — 03</span>
            </div>
            <div className="category-grid">
              {categories.map((category) => (
                <article className="category-card" key={category.title}>
                  <span className="category-icon">{category.icon}</span>
                  <div>
                    <h3>{category.title}</h3>
                    <p>{category.description}</p>
                  </div>
                  <span className="category-arrow">↗</span>
                </article>
              ))}
            </div>
          </section>

          <section className="features-section" id="imkoniyatlar">
            <div className="section-heading">
              <div>
                <span className="eyebrow">MAFKURA ARENA</span>
                <h2>Bu yerda qanday rivojlanasan?</h2>
              </div>
              <span className="section-index">03 — 03</span>
            </div>
            <div className="features-grid">
              {features.map((feature) => (
                <article className="feature-card" key={feature.number}>
                  <span className="feature-number">{feature.number}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>
          </section>

          <footer className="footer">
            <a href="#" className="footer-brand">MAFKURA ARENA</a>
            <span>Bilim bilan oldinga.</span>
            <span>© 2026 Mafkura Arena</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
