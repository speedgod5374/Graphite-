import { strFromU8, unzipSync } from "fflate";
export async function slides(file) {
  const slidesDir = /^ppt\/slides\/slide(\d+)\.xml$/;
  let total = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if (!slidesDir.test(f.name)) return false;
      total += f.originalSize;
      if (total > 90000000) throw Error("Slide text is too large.");
      return true;
    },
  });
  const paths = Object.keys(files).sort(
    (a, b) => Number(a.match(slidesDir)[1]) - Number(b.match(slidesDir)[1]),
  );
  const blocks = paths
    .map((path, i) => {
      const xml = new DOMParser().parseFromString(
        strFromU8(files[path]),
        "application/xml",
      );
      const lines = [...xml.getElementsByTagNameNS("*", "p")]
        .map((p) =>
          [...p.getElementsByTagNameNS("*", "t")]
            .map((n) => n.textContent)
            .join(""),
        )
        .filter(Boolean);
      return lines.length
        ? "## Slide " +
            (i + 1) +
            " · " +
            lines[0] +
            "\n\n" +
            lines.slice(1).join("\n\n")
        : "";
    })
    .filter(Boolean);
  if (!blocks.length)
    throw Error(
      "No readable PowerPoint text found. Export as a PDF to see the slides.",
    );
  return blocks.join("\n\n");
}
