import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import "@chauffagistes/cmn/ui/footer.css";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";

export const metadata: Metadata = {
    title: {
        default: "Statut des services — Les Chauffagistes",
        template: "%s | Statut Chauffagistes",
    },
    description:
        "État en temps réel de la pool de minage, du dashboard et des services Les Chauffagistes : incidents, maintenances et historique de disponibilité.",
    metadataBase: new URL("https://status.chauffagistes-btc.fr"),
    icons: {
        apple: [
            { url: "/apple-touch-icon.png" },
            { url: "/apple-touch-icon-128.png", sizes: "128x128" },
            { url: "/apple-touch-icon-256.png", sizes: "256x256" },
            { url: "/apple-touch-icon-512.png", sizes: "512x512" },
        ],
    },
    openGraph: {
        title: "Statut des services — Les Chauffagistes",
        description: "État en temps réel des services Les Chauffagistes.",
        url: "https://status.chauffagistes-btc.fr",
        siteName: "Les Chauffagistes",
        images: [{ url: "/brand.jpg", width: 1200, height: 630, alt: "Les Chauffagistes" }],
        locale: "fr_FR",
        type: "website",
    },
};

export const viewport: Viewport = {
    themeColor: "#cc640e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html lang="fr">
            <head>
                {/* Configuration runtime injectée par docker-entrypoint.sh (pas de NEXT_PUBLIC_*) */}
                {/* eslint-disable-next-line @next/next/no-sync-scripts */}
                <script src="/config.js" />
            </head>
            <body>
                <main style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
                    {/* La Navbar lit le pathname : hors Suspense, elle bloquerait les routes dynamiques */}
                    <Suspense fallback={null}>
                        <Navbar />
                    </Suspense>
                    {children}
                    <Footer />
                </main>
            </body>
        </html>
    );
}
