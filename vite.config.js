import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "");
  return {
    root: projectRoot,
    plugins: [react()],
    server: {
      proxy: {
        "/api": env.VITE_API_TARGET || `http://localhost:${env.PORT || "3001"}`,
      },
    },
  };
});
