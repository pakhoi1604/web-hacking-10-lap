import Link from 'next/link';

export default function Home() {
    return <div className="lab-shell"><header className="topbar"><Link className="brand" href="/"><b>LAB/07</b> · Cache Observatory</Link><span className="env-badge">patched control</span></header><main className="observatory"><section className="hero"><div className="hero-copy"><p className="eyebrow">Next.js 14.2.10 · defense</p><h1>Compare the patched victim.</h1><p>The same routes remain available with the cache-poisoning flaw fixed.</p></div><div className="cache-map" aria-hidden="true"><span className="pulse">PATCHED<br />CONTROL</span></div></section><section className="intro-panel"><p>Use this isolated origin to verify normal SSR still works while crafted requests do not replay.</p><div className="route-actions"><Link className="run-link run-link-secondary" href="/xss">Open route /xss →</Link><Link className="run-link" href="/dos">Open route /dos →</Link></div></section></main></div>;
}
