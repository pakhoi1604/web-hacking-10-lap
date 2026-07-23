export async function getServerSideProps() {
    return {
        redirect: {
            destination: '/dos',
            permanent: false
        }
    };
}

export default function PocRedirect() {
    return null;
}
