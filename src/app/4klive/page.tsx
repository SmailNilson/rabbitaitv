import type { Metadata } from "next";
import FourkliveContent from "./FourkliveContent";

export const metadata: Metadata = {
    // Absolute: with the " | RabbitAI TV" suffix the title ran past Google's ~60 characters.
    // "4K Live" and "APK" are how people search for the app.
    title: { absolute: "4Klive: 4K Live IPTV Player APK for Fire TV & Android TV" },
    description:
        "4Klive, the RabbitAI TV app: a native 4K IPTV player for Fire TV, Android TV and Google TV. Live TV, movies & series, EPG and catch-up. 7-day free trial.",
    keywords: [
        "4Klive",
        "IPTV player",
        "IPTV app for Smart TV",
        "Android TV IPTV app",
        "Fire TV IPTV",
        "Firestick IPTV player",
        "Google TV IPTV app",
        "4K IPTV player",
        "RabbitAI TV app",
    ],
    openGraph: {
        title: "4Klive — Premium 4K IPTV Player for your TV",
        description:
            "Native 4K player for Fire TV and Android TV. Live TV, movies & series, EPG and catch-up. Start a 7-day free trial.",
        type: "website",
        images: [{ url: "/images/4klive/home.jpg", width: 1920, height: 1080, alt: "4Klive home screen on a TV" }],
    },
    alternates: {
        canonical: "/4klive",
    },
};

// SoftwareApplication structured data for the 4Klive player.
const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "4Klive",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Android TV, Amazon Fire TV, Google TV",
    description:
        "Native 4K IPTV player for the living room — Live TV with EPG and catch-up, movies & series with Continue Watching, hardware-decode-first playback and fast channel zapping.",
    screenshot: ["home", "live-tv", "movies", "series", "tv-guide", "favorites", "search"].map(
        (name) => `https://www.rabbitaitv.com/images/4klive/${name}.jpg`,
    ),
    offers: {
        "@type": "Offer",
        price: "24.99",
        priceCurrency: "USD",
        description: "Lifetime license (one-time). 7-day free trial. Yearly plan also available.",
    },
};

export default function FourklivePage() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <FourkliveContent />
        </>
    );
}
