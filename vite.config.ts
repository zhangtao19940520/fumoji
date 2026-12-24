import { resolve } from "node:path";
import { defineConfig } from "vite";
import { createGenerator } from "ts-json-schema-generator";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "content-schema",
      resolveId(id) {
        if (id === "virtual:content-schema") return "\0" + id;
      },
      load(id) {
        if (id !== "\0virtual:content-schema") return;
        this.addWatchFile(resolve("src/content/types.ts"));
        const schema = createGenerator({
          path: "src/content/types.ts",
          type: "ContentPack",
          tsconfig: "tsconfig.json",
          skipTypeCheck: true,
        }).createSchema("ContentPack");
        return "export default " + JSON.stringify(schema);
      },
    },
  ],
  base: "./",
  build: {
    rollupOptions: {
      input: ["index.html", "editor.html"],
      output: { manualChunks: { react: ["react", "react-dom/client"] } },
    },
  },
});
