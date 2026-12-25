import { defineConfig } from "vite";

export default defineConfig({
  define: {
    CESIUM_BASE_URL: JSON.stringify("/cesiumStatic"),
  },

  server: {
    port: 5173,
    strictPort: true,
  },
});
