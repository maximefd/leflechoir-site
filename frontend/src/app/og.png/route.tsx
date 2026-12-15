import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/config/site";
import { OG_IMAGE } from "@/lib/seo";

// Image de partage (réseaux sociaux, messageries), écrite au build dans out/og.png. Une route plutôt que
// opengraph-image.tsx : l'export statique écrirait ce dernier sans extension, et Pages le servirait sans type.
export const dynamic = "force-static";

const size = { width: OG_IMAGE.width, height: OG_IMAGE.height };

// Charte B7 : le logo empilé, le titre de l'accueil, la grille PIANO sur sauge, l'adresse du site. La flèche seule (sans
// le trait tremblé, que le moteur de l'image ne sait pas dessiner).
const FLECHE =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="26" fill="#ffe14a"/>' +
      '<path d="M26 36h40v52 M44 68l22 22 22-22" fill="none" stroke="#17150f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  );
const MOT = ["P", "I", "A", "N", "O"];

export async function GET() {
  const [archivo, narrow] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/archivo-800.ttf")),
    readFile(join(process.cwd(), "public/fonts/archivo-narrow-700.ttf")),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", color: "#17150f", fontFamily: "Archivo" }}>
        <div style={{ width: "58%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 64px 0 80px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={FLECHE} width={112} height={112} alt="" />
          <div style={{ fontSize: "44px", marginTop: "20px", letterSpacing: "-0.02em" }}>{site.name}</div>
          <div style={{ fontSize: "64px", lineHeight: 1.05, marginTop: "28px", letterSpacing: "-0.03em" }}>
            Des mots fléchés pour ceux que tu aimes
          </div>
          <div style={{ fontSize: "28px", marginTop: "28px", color: "#555046" }}>{new URL(site.url).host}</div>
        </div>
        <div style={{ width: "42%", display: "flex", alignItems: "center", justifyContent: "center", background: "#e6eee2" }}>
          <div style={{ display: "flex", border: "5px solid #17150f", background: "#ffffff", fontFamily: "Archivo Narrow" }}>
            {MOT.map((lettre, index) => (
              <div
                key={index}
                style={{
                  width: "84px",
                  height: "84px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderLeft: index ? "2px solid #17150f" : "none",
                  background: "#ffe14a",
                  fontSize: "54px",
                }}
              >
                {lettre}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Archivo", data: archivo, weight: 800, style: "normal" },
        { name: "Archivo Narrow", data: narrow, weight: 700, style: "normal" },
      ],
    },
  );
}
