import ReactMarkdown from "react-markdown";

/** Rendu markdown des messages d'incident (HTML brut désactivé par défaut). */
export function Markdown({ children }: { children: string }) {
    return (
        <div className="markdown">
            <ReactMarkdown
                components={{
                    a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
                }}
            >
                {children}
            </ReactMarkdown>
        </div>
    );
}
