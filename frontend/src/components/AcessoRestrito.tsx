import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";

// Tela de bloqueio educada para quando o perfil logado não tem acesso a essa
// página. Usada como guarda no topo do componente de uma rota inteira.
export function AcessoRestrito({ mensagem }: { mensagem?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50">
          <Lock className="h-7 w-7 text-amber-500" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Acesso restrito</h1>
        <p className="mt-2 text-sm text-slate-500">
          {mensagem ?? "Seu perfil não tem permissão para acessar esta página."}
        </p>
        <Link
          to="/dashboard"
          className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
