import { AtSign, BookOpenText, ChartLine, Code, Globe, MessagesSquare, Video } from "lucide-react";
import { Footer as CmnFooter } from "@chauffagistes/cmn/ui";

const iconSize = 16;

export default function Footer() {
    return (
        <CmnFooter
            logoSrc="/brand-icon.png"
            logoAlt="Les Chauffagistes"
            brandName="Statut Chauffagistes"
            brandHref="/"
            tagline="État en temps réel des services Les Chauffagistes"
            sections={[
                {
                    title: "Réseaux",
                    links: [
                        { label: "Discord", href: "https://discord.gg/7fvxDPjRgj", external: true, icon: <MessagesSquare size={iconSize} /> },
                        { label: "X", href: "https://x.com/Chauff_pool", external: true, icon: <AtSign size={iconSize} /> },
                        { label: "YouTube", href: "https://www.youtube.com/@chauffagistes", external: true, icon: <Video size={iconSize} /> },
                    ],
                },
                {
                    title: "Ressources",
                    links: [
                        { label: "GitHub", href: "https://github.com/Les-Chauffagistes", external: true, icon: <Code size={iconSize} /> },
                        { label: "Wiki", href: "https://learn.chauffagistes-btc.fr", external: true, icon: <BookOpenText size={iconSize} /> },
                    ],
                },
                {
                    title: "Services",
                    links: [
                        { label: "Site principal", href: "https://chauffagistes-btc.fr", external: true, icon: <Globe size={iconSize} /> },
                        { label: "Dashboard", href: "https://heatboard.chauffagistes-btc.fr", external: true, icon: <ChartLine size={iconSize} /> },
                    ],
                },
            ]}
            bottomText="© 2024 — 2026 Les Chauffagistes"
            bottomSubtext="Bitcoin mining & chaleur utile"
        />
    );
}
