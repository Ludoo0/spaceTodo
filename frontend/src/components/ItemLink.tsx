import { LinkIcon } from "@/components/Icons";
import { type Messages, useT } from "@/i18n";

const SAFE_PROTOCOLS = new Set(["http:", "https:", "obsidian:"]);

/** What the link opens; null if the app must not show it. */
function describe(link: string, t: Messages["link"]): string | null {
  try {
    const url = new URL(link);
    if (!SAFE_PROTOCOLS.has(url.protocol)) return null;
    if (url.protocol === "obsidian:") {
      const file = url.searchParams.get("file");
      return file ? t.openObsidianFile(file) : t.openObsidian;
    }
    return t.open(url.host);
  } catch {
    return null;
  }
}

/** Links the app shows; the server accepts the same protocols. */
export function isSafeLink(link: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(link).protocol);
  } catch {
    return false;
  }
}

/** Small icon link for an item's optional link (web page or Obsidian note). */
export default function ItemLink({ link }: { link: string | null }) {
  const t = useT();
  if (!link) return null;
  const label = describe(link, t.link);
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
