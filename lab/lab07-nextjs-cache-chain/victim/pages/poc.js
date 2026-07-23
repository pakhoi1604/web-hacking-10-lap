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

export default function PocPage({ renderId, requestMarker, userAgent }) {
    return (
        <main>
            <h1>Next.js cache lab</h1>
            <p id="representation">HTML_PAGE</p>
            <p id="render-id">{renderId}</p>
            <p id="marker">{requestMarker}</p>
            <p id="user-agent">{userAgent}</p>
        </main>
    );
}
