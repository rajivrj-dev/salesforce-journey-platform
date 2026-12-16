import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders member-written Markdown safely: raw HTML is never rendered (react-markdown's default),
 * unsafe URLs (javascript:) are dropped, links open in a new tab marked as user content,
 * and images show as links so a post can't load trackers into other members' browsers.
 */
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="nofollow ugc noopener noreferrer">
      {children}
    </a>
  ),
  img: ({ src, alt }) =>
    typeof src === "string" && src ? (
      <a href={src} target="_blank" rel="nofollow ugc noopener noreferrer">
        {alt || "Image"} ↗
      </a>
    ) : null,
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
};

export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div
      className={`prose prose-slate max-w-none break-words prose-headings:font-display prose-pre:bg-ink-900 prose-pre:text-[13px] prose-a:text-brand-700 ${className}`}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
