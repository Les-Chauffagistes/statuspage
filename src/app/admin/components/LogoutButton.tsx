"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { logOut } from "@/lib/auth/client";

export function LogoutButton() {
    const router = useRouter();
    const [pending, start] = useTransition();
    return (
        <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() => start(async () => {
                await logOut();
                router.replace("/");
            })}
        >
            <LogOut size={16} /> Déconnexion
        </button>
    );
}
