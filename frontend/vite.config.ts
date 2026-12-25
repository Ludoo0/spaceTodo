import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Social previews (Open Graph) need absolute image URLs. PUBLIC_URL is the
// app's public address, passed at build time (docker-compose uses FRONTEND_URL).
// Without it the tags fall back to relative paths.
function publicUrl(): Plugin {
  const base = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
  return {
    name: "public-url",
    transformIndexHtml: (html) => html.replaceAll("%PUBLIC_URL%", base),
  };
}

export default defineConfig({
  plugins: [react(), publicUrl()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4000",
      "/auth": "http://localhost:4000",
      "/mcp": "http://localhost:4000",
      // OAuth sign-in for MCP clients
      "/.well-known/oauth-": "http://localhost:4000",
      "^/(authorize|token|register|revoke)(\\?.*)?$": "http://localhost:4000",
    },
  },
});
