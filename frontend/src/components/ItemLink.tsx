import { LinkIcon } from "@/components/Icons";

const SAFE_PROTOCOLS = new Set(["http:", "https:", "obsidian:"]);

function describe(link: string): string | null {
  try {
    const url = new URL(link);
    if (!SAFE_PROTOCOLS.has(url.protocol)) return null;
    if (url.protocol === "obsidian:") {
      const file = url.searchParams.get("file");
      return file ? `In Obsidian öffnen: ${file}` : "In Obsidian öffnen";
    }
    return `Link öffnen: ${url.host}`;
  } catch {
    return null;
  }
}

/** Links the app shows; the server accepts the same protocols. */
export function isSafeLink(link: string): boolean {
  return describe(link) !== null;
}

/** Small icon link for an item's optional link (web page or Obsidian note). */
export default function ItemLink({ link }: { link: string | null }) {
  if (!link) return null;
  const label = describe(link);
  // Only http(s) and obsidian:// are rendered; the server enforces the same.
  if (!label) return null;
  const external = !link.startsWith("obsidian:");
  return (
    <a
      className="item-link"
      href={link}
      title={label}
      aria-label={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <LinkIcon />
    </a>
  );
}
