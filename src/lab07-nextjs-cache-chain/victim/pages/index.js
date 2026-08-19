import Link from 'next/link';

export default function Home() {
    return (
        <div className="lab-shell">
            <header className="topbar">
                <Link className="brand" href="/"><b>LAB/07</b> · Cache Observatory</Link>
                <span className="env-badge">localhost / isolated</span>
            </header>
            <main className="observatory">
                <section className="hero">
                    <div className="hero-copy">
                        <p className="eyebrow">Pages Router · native cache study</p>
                        <h1>Observe the representation.</h1>
                        <p>One non-dynamic SSR route. One clean comparison. No proxy cache between the request and Next.js.</p>
                    </div>
                    <div className="cache-map" aria-hidden="true">
                        <span className="flow-line" />
                        <span className="pulse">CACHE<br />TRACE</span>
                    </div>
                </section>
                <section className="intro-panel">
                    <p>Choose the route for the exercise you are running. Both experiments stay local to the Next.js victim.</p>
                    <div className="route-actions" aria-label="Open a lab route">
                        <Link className="run-link run-link-secondary" href="/xss">Open route /xss →</Link>
                        <Link className="run-link" href="/dos">Open route /dos →</Link>
                    </div>
                </section>
                <section className="evidence-grid" aria-label="Experiment scope">
                    <article className="evidence-card"><span className="data-label">01 / route</span><strong>SSR only</strong><p>Uses getServerSideProps on a non-dynamic page.</p></article>
                    <article className="evidence-card"><span className="data-label">02 / boundary</span><strong>Direct origin</strong><p>Loopback traffic reaches the Next.js victim directly.</p></article>
                    <article className="evidence-card"><span className="data-label">03 / verdict</span><strong>Evidence first</strong><p>Replay is only valid when the clean response matches poison data.</p></article>
                </section>
            </main>
        </div>
    );
}
