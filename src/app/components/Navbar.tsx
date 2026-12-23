import { Navbar as CmnNavbar } from "@chauffagistes/cmn/ui";

export default function Navbar() {
    return (
        <CmnNavbar
            logoSrc="/brand-icon.png"
            logoAlt="Les Chauffagistes"
            links={[
                { label: "Statut", href: "/", exact: true },
                { label: "Historique", href: "/incidents" },
                { label: "Pool", href: "https://chauffagistes-btc.fr", external: true },
            ]}
        />
    );
}
