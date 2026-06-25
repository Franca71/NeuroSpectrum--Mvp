import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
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
  LogOut,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { clearToken, getToken, api, getUser } from "@/lib/api";
import { podeVerListaProfissionais, podeGerenciarConsultas } from "@/lib/permissions";

export const Route = createFileRoute("/agenda")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Agenda Geral" },
      { name: "description", content: "Visualize e gerencie a agenda da clínica." },
    ],
  }),
  component: AgendaPage,
});

// ---------- Types ----------
type Status = "confirmada" | "pendente" | "cancelada";
type Appointment = {
  id: string; // string do consulta_id, para bater com o tipo usado no grid
  patientId: string;
  patient: string;
  professionalId: string;
  professional: string;
  type: string;
  date: string; // yyyy-mm-dd
  start: string; // HH:mm
  end: string; // HH:mm
  status: Status;
};

type Paciente = { paciente_id: number; nome: string };
type Profissional = { profissional_id: number; nome: string; tipo: string };
type ConsultaApi = {
  consulta_id: number;
  paciente_id: number;
  profissional_id: number;
  paciente_nome?: string;
  profissional_nome?: string;
  data_hora: string; // "YYYY-MM-DD HH:MM:SS"
  duracao_min?: number;
  status?: string;
  modalidade?: string;
  observacoes?: string;
};

// Status do backend (português, capitalizado) <-> status visual da agenda
function statusApiParaVisual(status?: string): Status {
  if (status === "Cancelada") return "cancelada";
  if (status === "Agendada" || status === "Em Andamento") return "pendente";
  return "confirmada"; // Realizada, Concluido
}
function statusVisualParaApi(status: Status): string {
  if (status === "cancelada") return "Cancelada";
  if (status === "pendente") return "Agendada";
  return "Realizada";
}

function consultaApiParaAppointment(c: ConsultaApi): Appointment {
  const [data, hora] = (c.data_hora ?? " ").split(" ");
  return {
    id: String(c.consulta_id),
    patientId: String(c.paciente_id ?? ""),
    patient: c.paciente_nome ?? "—",
    professionalId: String(c.profissional_id ?? ""),
    professional: c.profissional_nome ?? "—",
    type: c.observacoes ?? "",
    date: data ?? "",
    start: hora ? hora.slice(0, 5) : "09:00",
    end: hora ? addMinutes(hora.slice(0, 5), c.duracao_min ?? 30) : "09:30",
    status: statusApiParaVisual(c.status),
  };
}

// ---------- Helpers ----------
const HOURS = Array.from({ length: 21 }, (_, i) => {
  const h = 8 + Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2, "0")}:${m}`;
});

const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_MINI = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function toISO(d: Date) {
  return d.toISOString().slice(0, 10);
}
function startOfWeek(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay()); // Sunday start; we'll skip Sunday in grid
  return x;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function statusColor(s: Status) {
  if (s === "confirmada") return "bg-emerald-100 border-emerald-300 text-emerald-900";
  if (s === "pendente") return "bg-amber-100 border-amber-300 text-amber-900";
  return "bg-rose-100 border-rose-300 text-rose-900";
}

// ---------- Component ----------
function AgendaPage() {
  const navigate = useNavigate();
  const perfil = getUser()?.perfil;
  const [items, setItems] = useState<Appointment[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [loading, setLoading] = useState(true);
  const [view] = useState<"Dia" | "Semana" | "Mês">("Semana");
  const [weekStart, setWeekStart] = useState<Date>(() => {
    const s = startOfWeek(new Date());
    s.setDate(s.getDate() + 1); // start on Monday
    return s;
  });
  const [miniMonth, setMiniMonth] = useState<Date>(() => new Date());
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [creatingAt, setCreatingAt] = useState<{ date: string; start: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      navigate({ to: "/" });
      return;
    }
    carregarTudo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  async function carregarTudo() {
    setLoading(true);
    try {
      const [consultas, listaPacientes, listaProfissionais] = await Promise.all([
        api<ConsultaApi[]>("/consultas"),
        api<Paciente[]>("/pacientes"),
        api<Profissional[]>("/profissionais"),
      ]);
      setItems(consultas.map(consultaApiParaAppointment));
      setPacientes(listaPacientes);
      setProfissionais(listaProfissionais);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao carregar agenda");
    } finally {
      setLoading(false);
    }
  }

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2200);
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  // Week days Mon..Sat (6 columns like the reference)
  const weekDays = useMemo(
    () => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const monthLabel = `${MONTHS[weekStart.getMonth()]} de ${weekStart.getFullYear()}`;

  // ---------- Resumo ----------
  const total = items.length;
  const confirmadas = items.filter((i) => i.status === "confirmada").length;
  const pendentes = items.filter((i) => i.status === "pendente").length;
  const canceladas = items.filter((i) => i.status === "cancelada").length;

  const porProfissional = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((i) => map.set(i.professional, (map.get(i.professional) ?? 0) + 1));
    const max = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count, pct: Math.round((count / max) * 100) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [items]);

  // ---------- Mini calendar ----------
  const miniGrid = useMemo(() => {
    const first = new Date(miniMonth.getFullYear(), miniMonth.getMonth(), 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: startPad }, () => null);
    for (let d = 1; d <= daysInMonth; d++)
      cells.push(new Date(miniMonth.getFullYear(), miniMonth.getMonth(), d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [miniMonth]);

  // ---------- CRUD ----------
  async function upsert(a: Appointment) {
    const exists = items.some((i) => i.id === a.id);
    try {
      const payload = {
        paciente_id: Number(a.patientId),
        profissional_id: Number(a.professionalId),
        data_hora: `${a.date} ${a.start}:00`,
        duracao_min: diffMinutes(a.start, a.end),
        status: statusVisualParaApi(a.status),
        observacoes: a.type || null,
      };
      if (exists) {
        await api(`/consultas/${a.id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await api("/consultas", { method: "POST", body: JSON.stringify(payload) });
      }
      notify(exists ? "Consulta atualizada" : "Consulta criada");
      await carregarTudo();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao salvar consulta");
    }
  }

  async function remove(id: string) {
    try {
      await api(`/consultas/${id}`, { method: "DELETE" });
      setItems((list) => list.filter((i) => i.id !== id));
      notify("Consulta removida");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao excluir consulta");
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col bg-[#0b1020] p-5 text-slate-200 md:flex">
        <div className="mb-8 flex items-center gap-2">
          <Logo className="h-9 w-9" />
          <span className="text-lg font-bold">NeuroSpectrum</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 text-sm">
          <NavLink to="/dashboard" icon={<Home className="h-4 w-4" />} label="Início" />
          <NavLink to="/patients" icon={<Users className="h-4 w-4" />} label="Pacientes" />
          {podeVerListaProfissionais(perfil) && (
            <NavLink
              to="/professionals"
              icon={<Stethoscope className="h-4 w-4" />}
              label="Profissionais"
            />
          )}
          <NavLink
            to="/appointments/new"
            icon={<CalendarDays className="h-4 w-4" />}
            label="Consultas"
          />
          <NavLink
            to="/agenda"
            icon={<ClipboardList className="h-4 w-4" />}
            label="Agenda"
            active
          />
          <NavLink to="/dashboard" icon={<FileText className="h-4 w-4" />} label="Relatórios" />
          <NavLink to="/dashboard" icon={<BookOpen className="h-4 w-4" />} label="Recursos" />
        </nav>
        <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4 text-sm">
          <NavLink to="/dashboard" icon={<Settings className="h-4 w-4" />} label="Configurações" />
          <NavLink to="/dashboard" icon={<HelpCircle className="h-4 w-4" />} label="Ajuda" />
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
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Agenda Geral</h1>
            <p className="text-sm text-slate-500">
              {loading ? "Carregando agenda..." : "Veja o resumo da sua clínica hoje."}
            </p>
          </div>
          {podeGerenciarConsultas(perfil) && (
            <button
              onClick={() => setCreatingAt({ date: toISO(weekDays[0]), start: "09:00" })}
              className="flex items-center gap-2 rounded-lg bg-[#0b1020] px-4 py-2 text-sm font-medium text-white hover:bg-[#161c36]"
            >
              <Plus className="h-4 w-4" /> Nova consulta
            </button>
          )}
        </header>

        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          {/* Calendar grid card */}
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-sm">
                {(["Dia", "Semana", "Mês"] as const).map((v) => (
                  <button
                    key={v}
                    className={`rounded-md px-3 py-1.5 ${
                      view === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setWeekStart(addDays(weekStart, -7))}
                  className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[140px] text-center text-sm font-medium text-slate-700">
                  {monthLabel}
                </span>
                <button
                  onClick={() => setWeekStart(addDays(weekStart, 7))}
                  className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-300" />{" "}
                  Indisponível
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />{" "}
                  Disponível
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                {/* Header row */}
                <div className="grid grid-cols-[64px_repeat(6,minmax(0,1fr))] border-b border-slate-200 text-xs font-medium text-slate-500">
                  <div className="px-2 py-2">Hora</div>
                  {weekDays.map((d) => (
                    <div key={toISO(d)} className="px-2 py-2 text-center">
                      <div>{WEEKDAYS_SHORT[d.getDay()]}</div>
                      <div className="text-slate-700">
                        {String(d.getDate()).padStart(2, "0")}/
                        {String(d.getMonth() + 1).padStart(2, "0")}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Body */}
                <div>
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="grid grid-cols-[64px_repeat(6,minmax(0,1fr))] border-b border-slate-100"
                    >
                      <div className="px-2 py-1 text-xs text-slate-400">{h}</div>
                      {weekDays.map((d) => {
                        const dateISO = toISO(d);
                        const cellItems = items.filter((i) => i.date === dateISO && i.start === h);
                        return (
                          <button
                            key={dateISO + h}
                            onClick={() => {
                              if (!podeGerenciarConsultas(perfil)) return;
                              cellItems[0]
                                ? setEditing(cellItems[0])
                                : setCreatingAt({ date: dateISO, start: h });
                            }}
                            className={`min-h-[36px] border-l border-slate-100 px-1 py-0.5 text-left ${
                              podeGerenciarConsultas(perfil)
                                ? "hover:bg-slate-50"
                                : "cursor-default"
                            }`}
                          >
                            {cellItems.map((c) => (
                              <span
                                key={c.id}
                                className={`block truncate rounded-md border px-1.5 py-0.5 text-[10px] leading-tight ${statusColor(c.status)}`}
                              >
                                <span className="block truncate font-semibold">{c.patient}</span>
                                <span className="block truncate">{c.type}</span>
                                <span className="block truncate text-[9px] opacity-75">
                                  {c.professional}
                                </span>
                              </span>
                            ))}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Right column */}
          <aside className="flex flex-col gap-4">
            {/* Mini calendar */}
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <button
                  onClick={() => setMiniMonth(new Date())}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  Hoje
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() - 1, 1))
                    }
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-medium text-slate-700">
                    {MONTHS[miniMonth.getMonth()]} {miniMonth.getFullYear()}
                  </span>
                  <button
                    onClick={() =>
                      setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 1))
                    }
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400">
                {WEEKDAYS_MINI.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
                {miniGrid.map((d, i) => {
                  if (!d) return <div key={i} />;
                  const isToday = sameDay(d, new Date());
                  const inWeek = weekDays.some((w) => sameDay(w, d));
                  return (
                    <button
                      key={i}
                      onClick={() => {
                        const ws = startOfWeek(d);
                        ws.setDate(ws.getDate() + 1);
                        setWeekStart(ws);
                      }}
                      className={`rounded-md py-1 ${
                        isToday
                          ? "bg-indigo-600 text-white"
                          : inWeek
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resumo */}
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Resumo do período</h3>
              <SummaryLine label="Total de Consultas" value={total} />
              <SummaryLine label="Consultas Confirmadas" value={confirmadas} tone="emerald" />
              <SummaryLine label="Consultas Pendentes" value={pendentes} tone="amber" />
              <SummaryLine label="Consultas Canceladas" value={canceladas} tone="rose" />
            </div>

            {/* Por profissional */}
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Consulta por profissional
              </h3>
              <ul className="space-y-3">
                {porProfissional.map((p) => (
                  <li key={p.name} className="flex items-center gap-3">
                    <div className="h-7 w-7 flex-none rounded-full bg-slate-200" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs text-slate-700">
                        <span className="truncate font-medium">{p.name}</span>
                        <span className="font-semibold">{p.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                          style={{ width: `${p.pct}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
                {porProfissional.length === 0 && (
                  <li className="text-xs text-slate-400">Sem dados</li>
                )}
              </ul>
            </div>
          </aside>
        </div>

        {toast && (
          <div className="fixed bottom-6 right-6 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </main>

      {(editing || creatingAt) && (
        <AppointmentModal
          initial={
            editing ??
            ({
              id: "",
              patientId: pacientes[0] ? String(pacientes[0].paciente_id) : "",
              patient: pacientes[0]?.nome ?? "",
              professionalId: profissionais[0] ? String(profissionais[0].profissional_id) : "",
              professional: profissionais[0]?.nome ?? "",
              type: "",
              date: creatingAt!.date,
              start: creatingAt!.start,
              end: addMinutes(creatingAt!.start, 30),
              status: "confirmada",
            } as Appointment)
          }
          isEdit={!!editing}
          pacientes={pacientes}
          profissionais={profissionais}
          onClose={() => {
            setEditing(null);
            setCreatingAt(null);
          }}
          onSave={(a) => {
            upsert(a);
            setEditing(null);
            setCreatingAt(null);
          }}
          onDelete={
            editing
              ? () => {
                  remove(editing.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function addMinutes(hhmm: string, mins: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function diffMinutes(start: string, end: string) {
  const [h1, m1] = start.split(":").map(Number);
  const [h2, m2] = end.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
}

// ---------- Modal ----------
function AppointmentModal({
  initial,
  isEdit,
  pacientes,
  profissionais,
  onClose,
  onSave,
  onDelete,
}: {
  initial: Appointment;
  isEdit: boolean;
  pacientes: Paciente[];
  profissionais: Profissional[];
  onClose: () => void;
  onSave: (a: Appointment) => void;
  onDelete?: () => void;
}) {
  const [form, setForm] = useState<Appointment>(initial);

  function update<K extends keyof Appointment>(k: K, v: Appointment[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.patientId || !form.professionalId) return;
    onSave(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {isEdit ? "Editar consulta" : "Nova consulta"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Paciente</span>
            <select
              value={form.patientId}
              required
              onChange={(e) => {
                const p = pacientes.find((x) => String(x.paciente_id) === e.target.value);
                update("patientId", e.target.value);
                if (p) update("patient", p.nome);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {pacientes.length === 0 && <option value="">Nenhum paciente cadastrado</option>}
              {pacientes.map((p) => (
                <option key={p.paciente_id} value={p.paciente_id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Profissional</span>
            <select
              value={form.professionalId}
              required
              onChange={(e) => {
                const p = profissionais.find((x) => String(x.profissional_id) === e.target.value);
                update("professionalId", e.target.value);
                if (p) update("professional", p.nome);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {profissionais.length === 0 && (
                <option value="">Nenhum profissional cadastrado</option>
              )}
              {profissionais.map((p) => (
                <option key={p.profissional_id} value={p.profissional_id}>
                  {p.nome} - {p.tipo}
                </option>
              ))}
            </select>
          </label>
          <ModalField
            label="Tipo de atendimento"
            value={form.type}
            onChange={(v) => update("type", v)}
          />
          <div className="grid grid-cols-3 gap-2">
            <ModalField
              label="Data"
              type="date"
              value={form.date}
              onChange={(v) => update("date", v)}
            />
            <ModalField
              label="Início"
              type="time"
              value={form.start}
              onChange={(v) => update("start", v)}
            />
            <ModalField
              label="Fim"
              type="time"
              value={form.end}
              onChange={(v) => update("end", v)}
            />
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
            <select
              value={form.status}
              onChange={(e) => update("status", e.target.value as Status)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="confirmada">Confirmada</option>
              <option value="pendente">Pendente</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </label>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b1020] px-4 py-2 text-sm font-medium text-white hover:bg-[#161c36]"
            >
              Salvar
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function ModalField({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />
    </label>
  );
}

// ---------- Small UI ----------
function NavLink({
  to,
  icon,
  label,
  active,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left transition ${
        active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-white/5"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function SummaryLine({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "emerald" | "amber" | "rose";
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-600"
      : tone === "amber"
        ? "text-amber-600"
        : tone === "rose"
          ? "text-rose-600"
          : "text-slate-900";
  return (
    <div className="mb-2 flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className={`text-base font-bold ${toneClass}`}>{value}</span>
    </div>
  );
}
