import { createFileRoute, useNavigate, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Home,
  Users,
  CalendarDays,
  ClipboardList,
  FileText,
  BookOpen,
  Settings,
  HelpCircle,
  Plus,
  UserPlus,
  Stethoscope,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  ArrowLeft,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { api, clearToken, getToken, getUser } from "@/lib/api";
import {
  podeVerListaProfissionais,
  podeCriarOuEditarPacientes,
  podeGerenciarProfissionais,
  rotuloPerfil,
} from "@/lib/permissions";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Dashboard" },
      { name: "description", content: "Painel da Secretaria NeuroSpectrum." },
    ],
  }),
  component: Dashboard,
});

type Consulta = {
  consulta_id: number;
  data_hora: string;
  paciente_nome?: string;
  paciente_data_nascimento?: string | null;
  profissional_nome?: string;
  status?: string;
  modalidade?: string;
  observacoes?: string;
};

function calcularIdade(dataNascimento?: string | null): number | null {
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

function Dashboard() {
  const navigate = useNavigate();
  const router = useRouter();
  const perfil = getUser()?.perfil;
  const [todasConsultas, setTodasConsultas] = useState<Consulta[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  // Carrega as consultas reais cadastradas no banco
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await api<Consulta[]>("/consultas");
        setTodasConsultas(data);
      } catch (e) {
        notify(e instanceof Error ? e.message : "Erro ao carregar consultas");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  // Consultas de hoje (comparando só a parte da data)
  const hojeISO = new Date().toISOString().slice(0, 10);
  const consultasHoje = todasConsultas.filter((c) => c.data_hora?.slice(0, 10) === hojeISO);

  // Próximas consultas (datas futuras, ordenadas, limitado a 4)
  const proximasConsultas = todasConsultas
    .filter((c) => c.data_hora && c.data_hora.slice(0, 10) >= hojeISO)
    .sort((a, b) => a.data_hora.localeCompare(b.data_hora))
    .slice(0, 4);

  async function handleEdit(c: Consulta) {
    const novoStatus = window.prompt(
      `Editar status da consulta de ${c.paciente_nome ?? "paciente"}\n(Agendada, Cancelada, Realizada, Concluido, Em Andamento)`,
      c.status ?? "Agendada",
    );
    if (!novoStatus) return;
    try {
      await api(`/consultas/${c.consulta_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: novoStatus }),
      });
      setTodasConsultas((list) =>
        list.map((x) => (x.consulta_id === c.consulta_id ? { ...x, status: novoStatus } : x)),
      );
      notify("Consulta atualizada");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao atualizar consulta");
    }
  }

  async function handleDelete(c: Consulta) {
    if (!window.confirm(`Excluir a consulta de ${c.paciente_nome ?? "paciente"}?`)) return;
    try {
      await api(`/consultas/${c.consulta_id}`, { method: "DELETE" });
      setTodasConsultas((list) => list.filter((x) => x.consulta_id !== c.consulta_id));
      notify("Consulta removida");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao excluir consulta");
    }
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  function handleBack() {
    if (window.history.length > 1) router.history.back();
    else navigate({ to: "/dashboard" });
  }

  const pageSize = 7;
  const totalPages = Math.max(1, Math.ceil(consultasHoje.length / pageSize));
  const visible = consultasHoje.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col bg-[#0b1020] p-5 text-slate-200 md:flex">
        <button
          onClick={handleBack}
          className="mb-4 flex items-center gap-2 self-start rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          aria-label="Voltar"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="mb-8 flex items-center gap-2">
          <Logo className="h-9 w-9" />
          <span className="text-lg font-bold">NeuroSpectrum</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 text-sm">
          <NavItem icon={<Home className="h-4 w-4" />} label="Início" active to="/dashboard" />
          <NavItem icon={<Users className="h-4 w-4" />} label="Pacientes" to="/patients" />
          {podeVerListaProfissionais(perfil) && (
            <NavItem
              icon={<Stethoscope className="h-4 w-4" />}
              label="Profissionais"
              to="/professionals"
            />
          )}
          <NavItem
            icon={<CalendarDays className="h-4 w-4" />}
            label="Consultas"
            to="/appointments/new"
          />
          <NavItem icon={<ClipboardList className="h-4 w-4" />} label="Agenda" to="/agenda" />
          <NavItem icon={<FileText className="h-4 w-4" />} label="Relatórios" />
          <NavItem icon={<BookOpen className="h-4 w-4" />} label="Recursos" />
        </nav>
        <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4 text-sm">
          <NavItem icon={<Settings className="h-4 w-4" />} label="Configurações" />
          <NavItem icon={<HelpCircle className="h-4 w-4" />} label="Ajuda" />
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
        <header className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">
            Olá, {getUser()?.nome ?? rotuloPerfil(perfil)}
          </h1>
        </header>

        <div className="mb-4 flex flex-wrap gap-2">
          {podeCriarOuEditarPacientes(perfil) && (
            <ActionBtn
              icon={<Plus className="h-4 w-4" />}
              label="Nova Consulta"
              onClick={() => navigate({ to: "/appointments/new" })}
            />
          )}
          {podeCriarOuEditarPacientes(perfil) && (
            <ActionBtn
              icon={<UserPlus className="h-4 w-4" />}
              label="Novo Paciente"
              onClick={() => navigate({ to: "/patients/new" })}
            />
          )}
          {podeGerenciarProfissionais(perfil) && (
            <ActionBtn
              icon={<Stethoscope className="h-4 w-4" />}
              label="Novo Profissional"
              onClick={() => navigate({ to: "/professionals/new" })}
            />
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Today's appointments */}
          <section className="rounded-2xl bg-white p-5 shadow-sm lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Agendamento de hoje</h2>
              <Link to="/dashboard" className="text-sm font-medium text-indigo-600 hover:underline">
                Ver todos os agendamentos
              </Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {visible.map((c) => (
                <li key={c.consulta_id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="w-14 text-sm font-semibold text-slate-900">
                    {c.data_hora?.slice(11, 16) ?? "--:--"}
                  </div>
                  <div className="min-w-[160px] flex-1">
                    <div className="text-sm font-semibold text-slate-900">
                      {c.paciente_nome ?? "—"}
                      {calcularIdade(c.paciente_data_nascimento) != null && (
                        <span className="ml-1 font-normal text-slate-400">
                          {calcularIdade(c.paciente_data_nascimento)} anos
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{c.observacoes}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                    {c.profissional_nome ?? "—"}
                  </span>
                  <StatusBadge status={c.status} />
                  <button
                    onClick={() => handleEdit(c)}
                    className="rounded-md bg-indigo-50 p-1.5 text-indigo-600 hover:bg-indigo-100"
                    aria-label="Editar"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c)}
                    className="rounded-md bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
              {!loading && visible.length === 0 && (
                <li className="py-6 text-center text-sm text-slate-500">
                  Nenhum agendamento para hoje.
                </li>
              )}
              {loading && (
                <li className="py-6 text-center text-sm text-slate-500">
                  Carregando agendamentos...
                </li>
              )}
            </ul>
            <div className="mt-3 flex items-center justify-end gap-2 text-sm">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`h-7 w-7 rounded-md text-xs ${
                    page === n
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 text-slate-700"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                disabled={page === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Calendar + Next */}
          <section className="space-y-5">
            <Calendar month={month} setMonth={setMonth} consultas={todasConsultas} />
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Próximas Consultas</h2>
              </div>
              <ul className="space-y-3">
                {proximasConsultas.map((c) => (
                  <li
                    key={c.consulta_id}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 p-2"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500 text-sm font-semibold text-white">
                      {c.paciente_nome?.charAt(0) ?? "?"}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-900">
                        {c.paciente_nome ?? "—"}
                      </div>
                      <div className="text-xs text-slate-500">{c.observacoes}</div>
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.data_hora
                        ? `${new Date(c.data_hora).toLocaleDateString("pt-BR")} - ${c.data_hora.slice(11, 16)}`
                        : "—"}
                    </div>
                  </li>
                ))}
                {proximasConsultas.length === 0 && (
                  <li className="py-3 text-center text-sm text-slate-500">
                    Nenhuma consulta futura.
                  </li>
                )}
              </ul>
              <button
                onClick={() => navigate({ to: "/agenda" })}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-50 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
              >
                <CalendarDays className="h-4 w-4" /> Ver todas as consultas
              </button>
            </div>
          </section>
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

function NavItem({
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

function ActionBtn({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
    >
      {icon}
      {label}
    </button>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const color =
    status === "Pendente"
      ? "bg-amber-100 text-amber-700"
      : status === "Cancelada"
        ? "bg-red-100 text-red-700"
        : "bg-green-100 text-green-700";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>{status ?? "—"}</span>
  );
}

function Calendar({
  month,
  setMonth,
  consultas,
}: {
  month: Date;
  setMonth: (d: Date) => void;
  consultas: Consulta[];
}) {
  const monthLabel = useMemo(
    () =>
      month
        .toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
        .replace(/^./, (c) => c.toUpperCase()),
    [month],
  );
  const days = useMemo(() => buildMonth(month), [month]);
  const today = new Date();

  // Conjunto de dias (YYYY-MM-DD) que têm pelo menos uma consulta, para desenhar o indicador
  const diasComConsulta = useMemo(
    () => new Set(consultas.map((c) => c.data_hora?.slice(0, 10)).filter(Boolean)),
    [consultas],
  );

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Calendário</h2>
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            className="rounded-md p-1 hover:bg-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-medium">{monthLabel}</span>
          <button
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            className="rounded-md p-1 hover:bg-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <div key={d} className="py-1 font-medium">
            {d}
          </div>
        ))}
        {days.map((d, i) => {
          const isToday =
            d &&
            d.getDate() === today.getDate() &&
            d.getMonth() === today.getMonth() &&
            d.getFullYear() === today.getFullYear();
          const iso = d ? d.toISOString().slice(0, 10) : null;
          const temConsulta = iso ? diasComConsulta.has(iso) : false;
          return (
            <div
              key={i}
              className={`relative aspect-square rounded-md p-1 text-sm ${
                !d ? "text-transparent" : "text-slate-700 hover:bg-indigo-50"
              } ${isToday ? "bg-indigo-600 text-white hover:bg-indigo-700" : ""}`}
            >
              {d ? d.getDate() : "."}
              {temConsulta && (
                <span
                  className={`absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${
                    isToday ? "bg-white" : "bg-rose-500"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function buildMonth(month: Date): (Date | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const cells: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= last.getDate(); d++)
    cells.push(new Date(month.getFullYear(), month.getMonth(), d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
