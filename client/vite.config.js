import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["recharts"],
          qr: ["qrcode.react", "html5-qrcode"],
          vendor: ["react", "react-dom", "react-router-dom", "axios", "lucide-react"],
        },
      },
    },
  },
});
