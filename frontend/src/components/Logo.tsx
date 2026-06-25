import logoBrain from "@/assets/logo-brain.png";

/**
 * Logo oficial do NeuroSpectrum (cérebro colorido em peças de quebra-cabeça).
 * Usar este componente em qualquer lugar que precise do ícone da marca,
 * em vez do ícone genérico <Brain /> do lucide-react, para manter consistência
 * visual em todas as telas.
 */
export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return <img src={logoBrain} alt="NeuroSpectrum" className={`${className} object-contain`} />;
}
