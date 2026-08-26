import { cn } from "@/lib/utils";

/**
 * Marca ClientHub — versão premium vetorial.
 * Usa currentColor, integrando-se a qualquer fundo (creme da landing ou
 * dark do app) com presença e contraste consistentes.
 *
 * Conceito: um arco aberto que abraça um núcleo central — "o cliente no
 * centro do seu crescimento". O movimento ascendente do arco sugere
 * evolução e cuidado contínuo.
 */
export const LogoMark = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    className={cn("h-7 w-7 text-foreground", className)}
    aria-hidden="true"
  >
    {/* arco que abraça o núcleo (abertura voltada para cima-direita) */}
    <path
      d="M21.8 7.6 A 9.6 9.6 0 1 0 25.6 18.4"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      fill="none"
    />
    {/* núcleo — o cliente no centro */}
    <circle cx="16" cy="16" r="3.5" fill="currentColor" />
  </svg>
);

interface LogoLockupProps {
  className?: string;
  markClassName?: string;
  wordClassName?: string;
  showWord?: boolean;
}

/** Mark + wordmark "ClientHub" — herda a cor do contexto (currentColor). */
export const LogoLockup = ({
  className,
  markClassName,
  wordClassName,
  showWord = true,
}: LogoLockupProps) => (
  <span className={cn("inline-flex items-center gap-2.5 text-foreground", className)}>
    <LogoMark className={cn("h-7 w-7", markClassName)} />
    {showWord && (
      <span className={cn("font-semibold tracking-tight", wordClassName)}>ClientHub</span>
    )}
  </span>
);

export default LogoLockup;
