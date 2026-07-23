import Link from 'next/link';

export default function Home() {
    return (
        <main>
            <h1>Lab07 Next.js native cache replay</h1>
            <p>Route thí nghiệm duy nhất là một Pages Router SSR route không động.</p>
            <Link href="/poc">Mở /poc</Link>
        </main>
    );
}
