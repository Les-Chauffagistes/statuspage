"use client";

import { useTransition } from "react";

/** Bouton qui demande confirmation avant d'exécuter une Server Action. */
export function ConfirmButton({
    action, confirm, children, className = "danger",
}: {
    action: () => Promise<void>;
    confirm: string;
    children: React.ReactNode;
    className?: string;
}) {
    const [pending, start] = useTransition();
    return (
        <button
            type="button"
            className={className}
            disabled={pending}
            onClick={() => {
                if (window.confirm(confirm)) start(() => action());
            }}
        >
            {children}
        </button>
    );
}
