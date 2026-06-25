import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Home,
  Users,
  CalendarDays,
  ClipboardList,
  FileText,
  BookOpen,
  Settings,
  HelpCircle,
  LogOut,
  Stethoscope,
  Search,
  Plus,
  Box,
  FlaskConical,
  FileBadge,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { api, clearToken, getToken, getUser } from "@/lib/api";
import { podeVerListaProfissionais, podeCriarOuEditarPacientes } from "@/lib/permissions";

export const Route = createFileRoute("/patients")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Pacientes" },
      {
        name: "description",
        content: "Visualize e gerencie todos os pacientes cadastrados na clínica.",
      },
    ],
  }),
  component: PatientsList,
});

type PacienteResumo = {
  paciente_id: number;
  nome: string;
  data_nascimento: string;
  cpf: string;
  status: "Ativo" | "Inativo";
  ultima_consulta: string | null;
};

type RespostaResumo = {
  total: number;
  ativos: number;
  totalFiltrado: number;
  page: number;
  pageSize: number;
  pacientes: PacienteResumo[];
};

const PAGE_SIZE = 7;

function calcularIdade(dataNascimento: string): number | null {
  if (!dataNascimento) return null;
  const nascimento = new Date(dataNascimento);
  if (Number.isNaN(nascimento.getTime())) return null;
  const hoje = new Date();
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAniversario =
    hoje.getMonth() < nascimento.getMonth() ||
    (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
  if (aindaNaoFezAniversario) idade -= 1;
  return idade;
}

function formatarData(iso: string | null): string {
  if (!iso) return "—";
  const data = new Date(iso.replace(" ", "T"));
  if (Number.isNaN(data.getTime())) return "—";
  return data.toLocaleDateString("pt-BR");
}

function iniciais(nome: string): string {
  return nome.trim().charAt(0).toUpperCase() || "?";
}

const AVATAR_COLORS = [
  "bg-indigo-500",
  "bg-green-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-sky-500",
];
function corAvatar(id: number): string {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function PatientsList() {
  const navigate = useNavigate();
  const perfil = getUser()?.perfil;
  const [dados, setDados] = useState<RespostaResumo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  useEffect(() => {
    const timer = setTimeout(() => carregar(), busca ? 350 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, page]);

  async function carregar() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (busca.trim()) params.set("busca", busca.trim());
      const data = await api<RespostaResumo>(`/pacientes/resumo?${params.toString()}`);
      setDados(data);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Erro ao carregar pacientes");
      setTimeout(() => setToast(null), 2500);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.totalFiltrado / PAGE_SIZE)) : 1;
  const inicioFaixa = dados && dados.totalFiltrado > 0 ? (page - 1) * PAGE_SIZE + 1 : 0;
  const fimFaixa = dados ? Math.min(page * PAGE_SIZE, dados.totalFiltrado) : 0;

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col bg-[#0b1020] p-5 text-slate-200 md:flex">
        <div className="mb-8 flex items-center gap-2">
          <Logo className="h-9 w-9" />
          <span className="text-lg font-bold">NeuroSpectrum</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 text-sm">
          <NavLink icon={<Home className="h-4 w-4" />} label="Início" to="/dashboard" />
          <NavLink icon={<Users className="h-4 w-4" />} label="Pacientes" to="/patients" active />
          {podeVerListaProfissionais(perfil) && (
            <NavLink
              icon={<Stethoscope className="h-4 w-4" />}
              label="Profissionais"
              to="/professionals"
            />
          )}
          <NavLink
            icon={<CalendarDays className="h-4 w-4" />}
            label="Consultas"
            to="/appointments/new"
          />
          <NavLink icon={<ClipboardList className="h-4 w-4" />} label="Agenda" to="/agenda" />
          <NavLink icon={<FileText className="h-4 w-4" />} label="Relatórios" />
          <NavLink icon={<BookOpen className="h-4 w-4" />} label="Recursos" />
        </nav>
        <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4 text-sm">
          <NavLink icon={<Settings className="h-4 w-4" />} label="Configurações" />
          <NavLink icon={<HelpCircle className="h-4 w-4" />} label="Ajuda" />
          <button
            onClick={handleLogout}
            className="mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-red-300 hover:bg-white/5"
          >
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-4 md:p-6">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Pacientes</h1>
            <p className="text-sm text-slate-500">
              Visualize e gerencie todos os pacientes cadastrados na clínica.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={busca}
              onChange={(e) => {
                setPage(1);
                setBusca(e.target.value);
              }}
              placeholder="Buscar pacientes"
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </header>

        {/* Stat cards */}
        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:max-w-xl">
          <StatCard
            icon={<Users className="h-6 w-6 text-indigo-600" />}
            value={dados?.total ?? "—"}
            label="Total de pacientes cadastrados"
          />
          <StatCard
            icon={<Box className="h-6 w-6 text-indigo-600" />}
            value={dados?.ativos ?? "—"}
            label="Ativos em acompanhamento"
          />
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-end">
            {podeCriarOuEditarPacientes(perfil) && (
              <button
                onClick={() => navigate({ to: "/patients/new" })}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> Novo Paciente
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Pacientes</th>
                  <th className="py-2 pr-3">Última consulta</th>
                  <th className="py-2 pr-3">Exames</th>
                  <th className="py-2 pr-3">Prontuário</th>
                  <th className="py-2 pr-3">Laudos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dados?.pacientes.map((p) => {
                  const idade = calcularIdade(p.data_nascimento);
                  return (
                    <tr key={p.paciente_id}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold text-white ${corAvatar(
                              p.paciente_id,
                            )}`}
                          >
                            {iniciais(p.nome)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{p.nome}</div>
                            <div className="text-xs text-slate-500">
                              ID: {String(p.paciente_id).padStart(5, "0")}
                              {idade != null ? ` - ${idade} anos` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatarData(p.ultima_consulta)}
                      </td>
                      <td className="py-3 pr-3">
                        <EmBreveBadge
                          icon={<FlaskConical className="h-3.5 w-3.5" />}
                          label="Exames"
                        />
                      </td>
                      <td className="py-3 pr-3">
                        <EmBreveBadge
                          icon={<FileText className="h-3.5 w-3.5" />}
                          label="Ver prontuário"
                        />
                      </td>
                      <td className="py-3 pr-3">
                        <EmBreveBadge icon={<FileBadge className="h-3.5 w-3.5" />} label="Laudo" />
                      </td>
                    </tr>
                  );
                })}
                {!loading && dados?.pacientes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      Nenhum paciente encontrado.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      Carregando pacientes...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
            <span>
              {dados && dados.totalFiltrado > 0
                ? `Mostrando ${inicioFaixa} a ${fimFaixa} de ${dados.totalFiltrado} pacientes`
                : "Nenhum paciente"}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Página anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: totalPaginas }, (_, i) => i + 1)
                .slice(0, 5)
                .map((n) => (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    className={`h-7 w-7 rounded-md text-xs font-medium ${
                      n === page ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              <button
                onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                disabled={page >= totalPaginas}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Próxima página"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {toast && (
          <div className="fixed bottom-6 right-6 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}

function NavLink({
  icon,
  label,
  active,
  to,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  to?: string;
}) {
  const className = `flex items-center gap-2 rounded-lg px-3 py-2 text-left transition ${
    active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-white/5"
  }`;
  if (to) {
    return (
      <Link to={to} className={className}>
        {icon}
        {label}
      </Link>
    );
  }
  return (
    <button className={className}>
      {icon}
      {label}
    </button>
  );
}

function StatCard({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <div className="rounded-xl bg-indigo-50 p-3">{icon}</div>
      <div>
        <div className="text-2xl font-bold text-slate-900">{value}</div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
    </div>
  );
}

// Funcionalidade ainda não implementada (exames, prontuário, laudos).
// Mostra um selo "Em breve" e fica desabilitado, em vez de simular um clique que não faz nada.
function EmBreveBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span
      title="Funcionalidade em breve"
      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-400"
    >
      {icon}
      {label}
      <span className="ml-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
        Em breve
      </span>
    </span>
  );
}
