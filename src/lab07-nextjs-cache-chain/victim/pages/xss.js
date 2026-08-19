import Link from 'next/link';

function boundedUserAgent(value) {
    return String(value || 'unknown').slice(0, 512);
}

export async function getServerSideProps({ req }) {
    const { randomUUID } = require('node:crypto');

    return {
        props: {
            renderId: randomUUID(),
            announcementHtml: boundedUserAgent(req.headers['user-agent'])
        }
    };
}

export default function XssPage({ renderId, announcementHtml }) {
    return (
        <div className="lab-shell">
            <header className="topbar">
                <Link className="brand" href="/"><b>LAB/07</b> · Cache Observatory</Link>
                <span className="env-badge">route /xss · local-only</span>
            </header>
            <main className="observatory dos-layout">
                <section className="route-panel">
                    <p className="eyebrow">Unsafe sink training route</p>
                    <h1>Observe reflected HTML.</h1>
                    <div className="route-rule" />
                    <p>This route intentionally renders the request User-Agent as HTML. It exists only to study the cache-replay prerequisite for stored XSS.</p>
                </section>
                <section className="inspection-panel" aria-labelledby="xss-inspection-title">
                    <span className="data-label">Unsafe announcement</span>
                    <h2 id="xss-inspection-title">Rendered user-agent</h2>
                    <div id="announcement" className="unsafe-announcement" dangerouslySetInnerHTML={{ __html: announcementHtml }} />
                    <dl className="readout">
                        <div><dt>Render ID</dt><dd id="render-id">{renderId}</dd></div>
                    </dl>
                    <Link className="back-link" href="/">← Back to observatory</Link>
                </section>
            </main>
        </div>
    );
}
