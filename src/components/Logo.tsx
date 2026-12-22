import { cn } from "@/lib/utils";

/**
 * Logo da marca "Vai Rolar?" — conceito "bola + wordmark".
 *
 * Substitui a antiga imagem do mascote (public/logo-img/logotipo.png). É 100%
 * vetorial (SVG + texto) e segue os tokens de tema:
 *   - a bola de basquete e o "?" usam a cor de marca (text-primary);
 *   - o texto "Vai Rolar" usa text-foreground, acompanhando claro/escuro.
 *
 * Por ser vetorial, fica nítido em qualquer tamanho (do header ao splash) e
 * não depende de arquivo de imagem.
 */
interface LogoProps {
  /** "sm" = header; "lg" = telas de auth/reset (maior). Padrão "sm". */
  size?: "sm" | "lg";
  /** Oculta o wordmark, deixando só a bola (útil p/ espaços estreitos). */
  showText?: boolean;
  /** Classes extras aplicadas ao contêiner. */
  className?: string;
}

/**
 * Marca da bola de basquete em traço (line-art).
 * Usa currentColor para herdar a cor de quem a renderiza (aqui, text-primary).
 */
function BasketballMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      strokeLinecap="round"
      className={className}
      role="img"
      aria-label="Vai Rolar? — bola de basquete"
    >
      <circle cx="32" cy="32" r="28" />
      <line x1="4" y1="32" x2="60" y2="32" />
      <line x1="32" y1="4" x2="32" y2="60" />
      <path d="M13 13 C 26 26, 26 38, 13 51" />
      <path d="M51 13 C 38 26, 38 38, 51 51" />
    </svg>
  );
}

export default function Logo({
  size = "sm",
  showText = true,
  className,
}: LogoProps) {
  const ballSize = size === "lg" ? "h-12 w-12 sm:h-14 sm:w-14" : "h-8 w-8";
  const textSize = size === "lg" ? "text-5xl sm:text-6xl" : "text-2xl";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BasketballMark className={cn("text-primary shrink-0", ballSize)} />
      {showText && (
        // Wordmark na fonte da marca (Bebas Neue); o "?" recebe a cor de marca.
        <span
          className={cn(
            "font-bold leading-none tracking-wide text-foreground",
            textSize
          )}
          style={{ fontFamily: "'Bebas Neue', sans-serif" }}
        >
          Vai Rolar<span className="text-primary">?</span>
        </span>
      )}
    </span>
  );
}
