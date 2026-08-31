import { html, render } from "htm/preact";
import { useEffect, useState } from "preact/hooks";
import { wallet, shortAddress } from "./wallet.js";

// ---------------------------------------------------------------------------
// Tiny hash router. No dependency needed for two routes.
// ---------------------------------------------------------------------------
function useRoute() {
  const [route, setRoute] = useState(() => window.location.hash.slice(1) || "/");
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash.slice(1) || "/");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

function navigate(path) {
  window.location.hash = path;
}

// ---------------------------------------------------------------------------
// Wallet connect button — shared between landing + app nav variants.
// ---------------------------------------------------------------------------
function useWallet() {
  const [state, setState] = useState(() => wallet.getState());
  useEffect(() => wallet.subscribe(setState), []);
  return state;
}

function WalletButton({ size }) {
  const w = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!w.configured) {
    return html`
      <button
        class="btn btn--ghost ${size === "sm" ? "btn--sm" : ""}"
        title="Set VITE_REOWN_PROJECT_ID to enable wallet connect"
        disabled
      >
        Wallet not configured
      </button>
    `;
  }

  if (w.address) {
    return html`
      <div class="wallet-menu">
        <button
          class="btn btn--ghost ${size === "sm" ? "btn--sm" : ""}"
          onClick=${() => setMenuOpen((v) => !v)}
        >
          <span class="wallet-dot"></span>
          ${shortAddress(w.address)}
        </button>
        ${menuOpen &&
        html`
          <div class="wallet-menu__pop">
            <button
              class="wallet-menu__item"
              onClick=${() => {
                setMenuOpen(false);
                wallet.disconnect();
              }}
            >
              Disconnect
            </button>
          </div>
        `}
      </div>
    `;
  }

  return html`
    <button
      class="btn btn--ghost ${size === "sm" ? "btn--sm" : ""}"
      disabled=${w.connecting}
      onClick=${() => wallet.connect()}
    >
      ${w.connecting ? "Connecting…" : "Connect Wallet"}
    </button>
  `;
}

// ---------------------------------------------------------------------------
// Shared nav — same visual language across landing + app.
// ---------------------------------------------------------------------------
function NavBar({ variant }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (variant !== "landing") return;
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll);
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [variant]);

  return html`
    <header class="nav ${variant === "landing" && scrolled ? "nav--scrolled" : ""} nav--${variant}">
      <div class="nav__inner">
        <a class="nav__brand" href="#/" onClick=${() => setMenuOpen(false)}>
          <span class="nav__logo">
            <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
              <path d="M6 20 L16 6 L26 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M6 26 L16 12 L26 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
            </svg>
          </span>
          <span class="nav__name">Nova</span>
        </a>

        <nav class="nav__links">
          <a href="#/swap">Swap</a>
          <a href="#/portfolio">Portfolio</a>
          <a href="#/activity">Activity</a>
          <a href="#/about">About</a>
        </nav>

        <div class="nav__actions">
          <${WalletButton} size="sm" />
          <button class="btn btn--primary btn--sm" onClick=${() => navigate("/swap")}>Launch App</button>
        </div>

        <button class="nav__burger" aria-label="Menu" onClick=${() => setMenuOpen((v) => !v)}>
          <span></span><span></span><span></span>
        </button>
      </div>

      ${menuOpen && html`
        <div class="nav__mobile">
          <a href="#/swap" onClick=${() => setMenuOpen(false)}>Swap</a>
          <a href="#/portfolio" onClick=${() => setMenuOpen(false)}>Portfolio</a>
          <a href="#/activity" onClick=${() => setMenuOpen(false)}>Activity</a>
          <a href="#/about" onClick=${() => setMenuOpen(false)}>About</a>
          <${WalletButton} />
          <button class="btn btn--primary" onClick=${() => { setMenuOpen(false); navigate("/swap"); }}>Launch App</button>
        </div>
      `}
    </header>
  `;
}

// ---------------------------------------------------------------------------
// Miniature, non-interactive swap card used purely as hero/product visual.
// ---------------------------------------------------------------------------
function SwapPreviewCard({ compact }) {
  return html`
    <div class="preview-card ${compact ? "preview-card--compact" : ""}">
      <div class="preview-card__head">
        <span>Swap</span>
        <span class="preview-card__slippage">0.5% slippage</span>
      </div>

      <div class="preview-field">
        <div class="preview-field__row">
          <span class="preview-field__label">You pay</span>
          <span class="preview-field__balance">Balance: 4.212</span>
        </div>
        <div class="preview-field__amount">
          <span class="token-pill"><span class="token-dot token-dot--eth"></span>ETH</span>
          <span class="preview-field__value">1.5</span>
        </div>
      </div>

      <div class="preview-arrow" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 4v16m0 0l-5-5m5 5l5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>

      <div class="preview-field">
        <div class="preview-field__row">
          <span class="preview-field__label">You receive</span>
          <span class="preview-field__balance">Balance: 1,204</span>
        </div>
        <div class="preview-field__amount">
          <span class="token-pill"><span class="token-dot token-dot--usdc"></span>USDC</span>
          <span class="preview-field__value">4,182.44</span>
        </div>
      </div>

      <div class="preview-route">
        <span>Rate</span>
        <span>1 ETH = 2,788.29 USDC</span>
      </div>
      <div class="preview-route">
        <span>Route</span>
        <span class="preview-route__badge">Smart · 3 hops</span>
      </div>
      <div class="preview-route">
        <span>Network</span>
        <span class="preview-route__ok">● Operational</span>
      </div>

      <button class="btn btn--primary preview-card__cta">Review Swap</button>
    </div>
  `;
}

function FloatingChip({ className, children }) {
  return html`<div class="chip ${className}">${children}</div>`;
}

// ---------------------------------------------------------------------------
// Landing page sections
// ---------------------------------------------------------------------------
function Hero() {
  return html`
    <section class="hero">
      <div class="hero__bg" aria-hidden="true"></div>
      <div class="hero__inner">
        <div class="hero__copy">
          <p class="eyebrow">Simple. Fast. Intelligent crypto swapping.</p>
          <h1>Swap crypto without the complexity.</h1>
          <p class="hero__sub">
            A faster, simpler way to swap digital assets with transparent
            pricing and intelligent routing.
          </p>
          <div class="hero__cta">
            <button class="btn btn--primary btn--lg" onClick=${() => navigate("/swap")}>Start Swapping</button>
            <button class="btn btn--ghost btn--lg" onClick=${() => navigate("/swap")}>Explore App</button>
          </div>
        </div>
        <div class="hero__visual">
          <div class="hero__ring" aria-hidden="true"></div>
          <${SwapPreviewCard} />
          <${FloatingChip} className="chip--rate">1 ETH = 2,788.29 USDC</${FloatingChip}>
          <${FloatingChip} className="chip--speed">Quote in 0.3s</${FloatingChip}>
        </div>
      </div>
    </section>
  `;
}

function Stats() {
  const stats = [
    ["$24.8M+", "Trading Volume"],
    ["18K+", "Swaps"],
    ["6.2K+", "Wallets"],
    ["0.3s", "Quote Response"],
  ];
  return html`
    <section class="stats">
      <div class="stats__inner">
        ${stats.map(
          ([value, label]) => html`
            <div class="stat">
              <p class="stat__value">${value}</p>
              <p class="stat__label">${label}</p>
            </div>
          `
        )}
      </div>
    </section>
  `;
}

function HowItWorks() {
  const steps = [
    ["01", "Connect", "Connect your wallet securely."],
    ["02", "Choose", "Select the assets you want to swap."],
    ["03", "Swap", "Review the quote and complete your transaction."],
  ];
  return html`
    <section class="section how">
      <div class="section__head">
        <h2>How it works</h2>
        <p>Three steps, no friction.</p>
      </div>
      <div class="how__grid">
        ${steps.map(
          ([num, title, desc]) => html`
            <div class="how__card">
              <span class="how__num">${num}</span>
              <h3>${title}</h3>
              <p>${desc}</p>
            </div>
          `
        )}
      </div>
    </section>
  `;
}

function Showcase() {
  return html`
    <section class="section showcase">
      <div class="showcase__inner">
        <div class="showcase__copy">
          <h2>Everything you need to swap, in one place.</h2>
          <p>
            Compare your route, review your execution details, and swap with
            confidence from a single interface.
          </p>
          <button class="btn btn--primary" onClick=${() => navigate("/swap")}>Open Swap</button>
        </div>
        <div class="showcase__visual">
          <${SwapPreviewCard} />
        </div>
      </div>
    </section>
  `;
}

function Features() {
  const features = [
    ["Smart Routing", "Find efficient swap routes across available liquidity."],
    ["Transparent Quotes", "See the estimated output, fees, price impact, and minimum received before confirming."],
    ["Non-Custodial", "Your assets remain under your control."],
    ["Fast Execution", "Designed for quick quote generation and a responsive trading experience."],
    ["Multi-Token", "Swap between supported digital assets from one interface."],
    ["Portfolio Visibility", "Track your holdings and recent activity from the same application."],
  ];
  return html`
    <section class="section features">
      <div class="section__head">
        <h2>Built to feel effortless</h2>
        <p>A focused feature set, without the clutter.</p>
      </div>
      <div class="features__grid">
        ${features.map(
          ([title, desc]) => html`
            <div class="feature">
              <div class="feature__icon" aria-hidden="true"></div>
              <h3>${title}</h3>
              <p>${desc}</p>
            </div>
          `
        )}
      </div>
    </section>
  `;
}

function Security() {
  const points = [
    "Non-custodial architecture",
    "Transaction transparency",
    "Quote visibility",
    "Slippage awareness",
    "Wallet-controlled execution",
  ];
  return html`
    <section class="section security">
      <div class="security__inner">
        <div class="security__copy">
          <h2>Built for confident execution.</h2>
          <p>Review the details that matter before you confirm anything — nothing is hidden and nothing is automatic.</p>
        </div>
        <ul class="security__list">
          ${points.map((p) => html`<li><span class="tick">✓</span>${p}</li>`)}
        </ul>
      </div>
    </section>
  `;
}

function FinalCta() {
  return html`
    <section class="section final-cta">
      <div class="final-cta__inner">
        <h2>Your next swap is only a click away.</h2>
        <p>Connect your wallet and experience a simpler way to swap crypto.</p>
        <button class="btn btn--primary btn--lg" onClick=${() => navigate("/swap")}>Start Swapping</button>
      </div>
    </section>
  `;
}

function Footer() {
  return html`
    <footer class="footer">
      <div class="footer__inner">
        <div class="footer__brand">
          <span class="nav__logo">
            <svg viewBox="0 0 32 32" width="20" height="20" aria-hidden="true">
              <path d="M6 20 L16 6 L26 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M6 26 L16 12 L26 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
            </svg>
          </span>
          <div>
            <p class="footer__name">Nova</p>
            <p class="footer__desc">A faster, simpler way to swap digital assets.</p>
          </div>
        </div>

        <div class="footer__cols">
          <div class="footer__col">
            <h4>Product</h4>
            <a href="#/swap">Swap</a>
            <a href="#/portfolio">Portfolio</a>
            <a href="#/activity">Activity</a>
          </div>
          <div class="footer__col">
            <h4>Resources</h4>
            <a href="#/about">Documentation</a>
            <a href="#/about">Community</a>
          </div>
          <div class="footer__col">
            <h4>Connect</h4>
            <a href="#">X / Twitter</a>
            <a href="#">GitHub</a>
          </div>
          <div class="footer__col">
            <h4>Legal</h4>
            <a href="#">Terms</a>
            <a href="#">Privacy</a>
          </div>
        </div>
      </div>
      <p class="footer__bottom">© ${new Date().getFullYear()} Nova. Demo product — not financial advice.</p>
    </footer>
  `;
}

function Landing() {
  return html`
    <div class="landing">
      <${NavBar} variant="landing" />
      <${Hero} />
      <${Stats} />
      <${HowItWorks} />
      <${Showcase} />
      <${Features} />
      <${Security} />
      <${FinalCta} />
      <${Footer} />
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Existing / placeholder application screens.
// ---------------------------------------------------------------------------
function SwapApp() {
  return html`
    <div class="app-screen">
      <${NavBar} variant="app" />
      <main class="app-screen__body">
        <${SwapPreviewCard} />
      </main>
    </div>
  `;
}

function SimpleScreen({ title, body }) {
  return html`
    <div class="app-screen">
      <${NavBar} variant="app" />
      <main class="app-screen__body">
        <div class="simple-card">
          <h1>${title}</h1>
          <p>${body}</p>
        </div>
      </main>
    </div>
  `;
}

function App() {
  const route = useRoute();

  if (route === "/swap") return html`<${SwapApp} />`;
  if (route === "/portfolio")
    return html`<${SimpleScreen} title="Portfolio" body="Your holdings and balances will appear here." />`;
  if (route === "/activity")
    return html`<${SimpleScreen} title="Activity" body="Your recent swaps and transactions will appear here." />`;
  if (route === "/about")
    return html`<${SimpleScreen} title="About Nova" body="Nova is a simple, fast, intelligent crypto swapping app." />`;

  return html`<${Landing} />`;
}

render(html`<${App} />`, document.getElementById("root"));