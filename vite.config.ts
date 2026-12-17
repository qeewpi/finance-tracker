import path from "path";
import fs from "fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

function copySingleFileToAppHtml() {
  return {
    name: "copy-singlefile-to-app-html",
    closeBundle() {
      const candidates = [
        path.resolve(__dirname, "dist/src/app.html"),
        path.resolve(__dirname, "dist/app.html"),
      ];
      const builtPath = candidates.find((p) => fs.existsSync(p));
      const outPath = path.resolve(__dirname, "App.html");
      if (builtPath) {
        fs.copyFileSync(builtPath, outPath);
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    copySingleFileToAppHtml(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "src/app.html"),
    },
  },
});
