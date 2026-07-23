import Link from 'next/link';

export async function getServerSideProps({ req }) {
    const { randomUUID } = require('node:crypto');

    return {
        props: {
            renderId: randomUUID(),
            requestMarker: String(req.headers['x-lab-marker'] || 'clean'),
            userAgent: String(req.headers['user-agent'] || 'unknown')
        }
    };
}

export default function DosPage({ renderId, requestMarker, userAgent }) {
    return (
        <div className="lab-shell">
            <header className="topbar">
                <Link className="brand" href="/"><b>LAB/07</b> · Cache Observatory</Link>
                <span className="env-badge">route /dos</span>
            </header>
            <main className="observatory dos-layout">
                <section className="route-panel">
                    <p className="eyebrow">Server-side representation</p>
                    <h1>Fresh render, visible evidence.</h1>
                    <div className="route-rule" />
                    <p>This page is intentionally a normal SSR route. Its readout helps compare the ordinary HTML response with a crafted data request.</p>
                </section>
                <section className="inspection-panel" aria-labelledby="inspection-title">
                    <span className="data-label">Response inspection</span>
                    <h2 id="inspection-title">Current render</h2>
                    <dl className="readout">
                        <div><dt>Representation</dt><dd id="representation" className="state-good">HTML_PAGE</dd></div>
                        <div><dt>Render ID</dt><dd id="render-id">{renderId}</dd></div>
                        <div><dt>Training marker</dt><dd id="marker">{requestMarker}</dd></div>
                        <div><dt>User agent</dt><dd id="user-agent">{userAgent}</dd></div>
                    </dl>
                    <Link className="back-link" href="/">← Back to observatory</Link>
                </section>
            </main>
        </div>
    );
}
