import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Stethoscope, UserRound, Settings, Check, LogIn, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/Logo";
import { getToken } from "@/lib/api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Quem está acessando?" },
      { name: "description", content: "Selecione o seu perfil para entrar no NeuroSpectrum." },
    ],
  }),
  component: SelecaoPerfil,
});

type PerfilCard = {
  key: "profissional" | "secretaria" | "administrador";
  titulo: string;
  Icon: LucideIcon;
  descricao: string;
  itens: string[];
  // Classes completas (strings estáticas) para o JIT do Tailwind detectar.
  iconWrap: string;
  titulo_cor: string;
  check: string;
  borda: string;
  btn: string;
};

const PERFIS: PerfilCard[] = [
  {
    key: "profissional",
    titulo: "Profissional",
    Icon: Stethoscope,
    descricao:
      "Para psicólogos, neuropsicólogos, fonoaudiólogos, terapeutas e outros profissionais da saúde.",
    itens: [
      "Gerenciar pacientes e prontuários",
      "Realizar avaliações e anotações",
      "Emitir laudos e relatórios",
      "Acompanhar a evolução dos pacientes",
    ],
    iconWrap: "bg-indigo-100 text-indigo-600",
    titulo_cor: "text-indigo-700",
    check: "text-indigo-500",
    borda: "hover:border-indigo-400",
    btn: "bg-indigo-600 hover:bg-indigo-700",
  },
  {
    key: "secretaria",
    titulo: "Secretária",
    Icon: UserRound,
    descricao:
      "Para secretárias e equipe administrativa responsáveis por cadastros e agendamentos.",
    itens: [
      "Cadastrar pacientes",
      "Agendar e gerenciar consultas",
      "Controlar agenda e atendimentos",
    ],
    iconWrap: "bg-emerald-100 text-emerald-600",
    titulo_cor: "text-emerald-700",
    check: "text-emerald-500",
    borda: "hover:border-emerald-400",
    btn: "bg-emerald-600 hover:bg-emerald-700",
  },
  {
    key: "administrador",
    titulo: "Administrador",
    Icon: Settings,
    descricao:
      "Para administradores e gestores que supervisionam o funcionamento do sistema.",
    itens: [
      "Gerenciar usuários e acessos",
      "Monitorar consultas e atendimentos",
      "Configurar parâmetros do sistema",
      "Garantir a organização e a segurança dos dados",
    ],
    iconWrap: "bg-blue-100 text-blue-700",
    titulo_cor: "text-blue-700",
    check: "text-blue-600",
    borda: "hover:border-blue-400",
    btn: "bg-blue-700 hover:bg-blue-800",
  },
];

function SelecaoPerfil() {
  const navigate = useNavigate();

  // Quem já está logado não precisa ver o seletor — vai direto pro sistema.
  useEffect(() => {
    if (getToken()) navigate({ to: "/dashboard" });
  }, [navigate]);

  function entrar(perfil: PerfilCard["key"]) {
    navigate({ to: "/login", search: { perfil } });
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Painel de marca (à esquerda no desktop, topo no mobile) */}
      <aside className="flex flex-col gap-6 bg-gradient-to-b from-indigo-500 via-violet-500 to-indigo-600 p-8 text-white lg:w-[340px] lg:p-10">
        <div className="flex items-center gap-2">
          <Logo className="h-10 w-10" />
          <span className="text-xl font-bold">NeuroSpectrum</span>
        </div>
        <div className="lg:mt-6">
          <h2 className="text-3xl font-bold leading-tight">
            Sua jornada,
            <br />
            seu acesso,
            <br />
            sua evolução
          </h2>
          <p className="mt-4 max-w-xs text-sm text-indigo-100">
            No NeuroSpectrum, cada perfil tem um papel importante para oferecer o melhor cuidado e
            organização.
          </p>
          <p className="mt-4 max-w-xs text-sm text-indigo-100">
            Escolha quem está acessando o sistema para continuarmos.
          </p>
        </div>
      </aside>

      {/* Área dos cards */}
      <main className="flex-1 bg-slate-50 px-6 py-10 lg:px-12">
        <header className="mx-auto mb-8 max-w-5xl text-center">
          <h1 className="text-3xl font-bold text-slate-900">Quem está acessando?</h1>
          <p className="mt-1 text-sm text-slate-500">
            Selecione o seu perfil para entrar no NeuroSpectrum
          </p>
        </header>

        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
          {PERFIS.map(({ key, titulo, Icon, descricao, itens, iconWrap, titulo_cor, check, borda, btn }) => (
            <section
              key={key}
              className={`flex flex-col rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm transition ${borda}`}
            >
              <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${iconWrap}`}>
                <Icon className="h-8 w-8" />
              </div>
              <h3 className={`mt-4 text-center text-xl font-bold ${titulo_cor}`}>{titulo}</h3>
              <p className="mt-2 text-center text-sm text-slate-500">{descricao}</p>

              <ul className="mt-5 flex-1 space-y-2">
                {itens.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${check}`} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => entrar(key)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-white shadow-sm transition ${btn}`}
              >
                Entrar
                <LogIn className="h-4 w-4" />
              </button>
            </section>
          ))}
        </div>

        <p className="mx-auto mt-8 max-w-5xl text-center text-xs text-slate-400">
          As contas de profissional e secretária são criadas pelo administrador, dentro do sistema.
        </p>
      </main>
    </div>
  );
}
