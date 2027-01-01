import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {
  cpSync,
  readFileSync,
  readdirSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

function assets() {
  return {
    name: "folio-resources",
    apply: "build",
    writeBundle() {
      for (let f of ["cmaps", "standard_fonts", "wasm"])
        cpSync("node_modules/pdfjs-dist/" + f, "dist/pdf-resources/" + f, {
          recursive: true,
        });
      let notices = [];
      for (const [path, pkg] of Object.entries(
        JSON.parse(readFileSync("./package-lock.json")).packages,
      )) {
        if (!path || pkg.dev || !existsSync(path)) continue;
        const file = readdirSync(path).find((x) =>
          /^licen[cs]e(\.md|\.txt)?$/i.test(x),
        );
        if (file)
          notices.push(
            path.split("node_modules/").at(-1) +
              " " +
              pkg.version +
              "\n" +
              readFileSync(join(path, file), "utf8"),
          );
      }
      writeFileSync("dist/licenses.txt", notices.join("\n\n"));
    },
  };
}
export default defineConfig({
  plugins: [react(), assets()],
  build: { target: "es2022", chunkSizeWarningLimit: 1700 },
  worker: { format: "es" },
});
