import type { Metadata } from "next";
import BuyContent from "./BuyContent";

export const metadata: Metadata = {
    title: "Buy 4Klive — License for your TV",
    description:
        "Buy your 4Klive license (lifetime or 1 year) for the TV code shown on your screen. Your TV unlocks on its own once it’s paid.",
    // Reached from the TV's lock-screen QR — a utility page, kept out of search like /activate.
    robots: { index: false, follow: false },
    alternates: { canonical: "/buy" },
};

export default function BuyPage() {
    return <BuyContent />;
}
