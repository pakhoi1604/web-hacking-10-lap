import Link from 'next/link';

function boundedUserAgent(value) {
    return String(value || 'unknown').slice(0, 512);
}

export async function getServerSideProps({ req }) {
    const { randomUUID } = require('node:crypto');

    return {
        props: {
            renderId: randomUUID(),
            announcementText: boundedUserAgent(req.headers['user-agent'])
        }
    };
}

export default function SecureXssPage({ renderId, announcementText }) {
    return (
        <div className="lab-shell">
            <header className="topbar">
                <Link className="brand" href="/"><b>LAB/07</b> · Cache Observatory</Link>
                <span className="env-badge">route /xss · patched</span>
            </header>
            <main className="observatory dos-layout">
                <section className="route-panel">
                    <p className="eyebrow">Output encoding enabled</p>
                    <h1>Observe safe text.</h1>
                    <div className="route-rule" />
                    <p>User-Agent remains observable for the lab, but is rendered as text rather than browser-interpreted markup.</p>
                </section>
                <section className="inspection-panel" aria-labelledby="xss-inspection-title">
                    <span className="data-label">Safe announcement</span>
                    <h2 id="xss-inspection-title">Rendered user-agent</h2>
                    <div id="announcement" className="unsafe-announcement">{announcementText}</div>
                    <dl className="readout">
                        <div><dt>Render ID</dt><dd id="render-id">{renderId}</dd></div>
                    </dl>
                    <Link className="back-link" href="/">← Back to observatory</Link>
                </section>
            </main>
        </div>
    );
}
