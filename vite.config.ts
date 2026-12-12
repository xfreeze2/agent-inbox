import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(({ mode }) => ({
  build: { outDir: mode === "demo" ? "dist/demo" : "dist/web" },
  ...(mode === "demo" && {
    envDir: false,
    base: "./",
  }),
  plugins: [
    react(),
    tailwindcss(),
    mode === "demo" && {
      name: "sample-only",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => {
          if (!html.includes("/src/main.tsx")) {
            throw new Error("Cannot safely replace the live entry for the demo");
          }
          return html
            .replace("/src/main.tsx", "/src/demo.tsx")
            .replace(
              "<title>Agent Inbox</title>",
              "<title>Agent Inbox · Demo</title>",
            )
            .replace(
              "<head>",
              `<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'" />`,
            );
        },
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}));
