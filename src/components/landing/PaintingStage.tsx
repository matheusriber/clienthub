import type { ReactNode } from "react";
import canvas1 from "@/assets/canvas-landscape-1.png";
import canvas2 from "@/assets/canvas-landscape-2.png";
import canvas3 from "@/assets/canvas-landscape-3.png";

export const canvases = { canvas1, canvas2, canvas3 };

/**
 * Palco editorial: a janela de produto flutua sobre uma tela pictórica
 * (pintura luminista quente), no padrão das seções visuais do Cursor.
 */
export const PaintingStage = ({ image, children }: { image: string; children: ReactNode }) => (
  <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-black/10 shadow-[0_40px_120px_-40px_rgba(40,32,22,0.55)]">
    <img src={image} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
    {/* profundidade quente para destacar a janela */}
    <div
      className="absolute inset-0"
      style={{ background: "radial-gradient(130% 120% at 50% -10%, transparent 38%, rgba(36,30,22,0.5) 100%)" }}
    />
    <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/25" />
    <div className="relative p-4 sm:p-8 lg:p-12">{children}</div>
  </div>
);

/* Moldura da janela flutuante sobre o palco */
export const FloatingWindow = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl overflow-hidden border border-black/10 bg-card ring-1 ring-black/5 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.55)]">
    {children}
  </div>
);
