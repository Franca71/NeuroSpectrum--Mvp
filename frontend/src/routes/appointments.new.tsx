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
  ArrowLeft,
  User as UserIcon,
  Stethoscope,
  ClipboardList as ClipboardIcon,
  MapPin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { clearToken, getToken, api, getUser } from "@/lib/api";
import { podeVerListaProfissionais, podeGerenciarConsultas } from "@/lib/permissions";
import { AcessoRestrito } from "@/components/AcessoRestrito";

export const Route = createFileRoute("/appointments/new")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Marcar Consulta" },
      {
        name: "description",
        content: "Agende uma nova consulta verificando a disponibilidade do profissional.",
      },
    ],
  }),
  component: NewAppointment,
});

type Paciente = { paciente_id: number; nome: string; data_nascimento: string };
type Profissional = { profissional_id: number; nome: string; tipo: string; especialidade?: string };

type AppointmentForm = {
  paciente_id: string;
  profissional_id: string;
  serviceType: string;
  location: string;
  date: string;
  horario: string;
};

const SERVICES = ["Acompanhamento TEA", "Avaliação inicial", "Sessão de terapia"];
const LOCATIONS = ["Unidade Santa Maria", "Unidade Centro", "Atendimento online"];

const DEFAULT: AppointmentForm = {
  paciente_id: "",
  profissional_id: "",
  serviceType: SERVICES[0],
  location: LOCATIONS[0],
  date: "",
  horario: "",
};

type DaySlot = { day: string; month: string; weekday: string; iso: string };

const QUANTIDADE_DIAS_VISIVEIS = 6;

function buildDays(inicio: Date): DaySlot[] {
  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const meses = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ];
  return Array.from({ length: QUANTIDADE_DIAS_VISIVEIS }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return {
      day: String(d.getDate()).padStart(2, "0"),
      month: meses[d.getMonth()],
      weekday: weekdays[d.getDay()],
      iso: d.toISOString().slice(0, 10),
    };
  });
}

type HorarioLivre = { horario: string; disponivel: boolean };

function NewAppointment() {
  const navigate = useNavigate();
  const [form, setForm] = useState<AppointmentForm>(DEFAULT);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [loadingListas, setLoadingListas] = useState(true);
  const [cursorDias, setCursorDias] = useState<Date>(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return hoje;
  });
  const [horarios, setHorarios] = useState<HorarioLivre[]>([]);
  const [loadingHorarios, setLoadingHorarios] = useState(false);
  const days = useMemo(() => buildDays(cursorDias), [cursorDias]);

  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  // Carrega pacientes e profissionais reais cadastrados no banco
  useEffect(() => {
    (async () => {
      setLoadingListas(true);
      try {
        const [listaPacientes, listaProfissionais] = await Promise.all([
          api<Paciente[]>("/pacientes"),
          api<Profissional[]>("/profissionais"),
        ]);
        setPacientes(listaPacientes);
        setProfissionais(listaProfissionais);
        setForm((f) => ({
          ...f,
          paciente_id: listaPacientes[0] ? String(listaPacientes[0].paciente_id) : "",
          profissional_id: listaProfissionais[0]
            ? String(listaProfissionais[0].profissional_id)
            : "",
        }));
      } catch (e) {
        setToast(e instanceof Error ? e.message : "Erro ao carregar pacientes/profissionais");
      } finally {
        setLoadingListas(false);
      }
    })();
  }, []);

  // Sempre que mudar o profissional ou a data escolhida, busca os horários
  // realmente livres dele (disponibilidade cadastrada menos consultas já marcadas)
  useEffect(() => {
    if (!form.profissional_id || !form.date) {
      setHorarios([]);
      return;
    }
    (async () => {
      setLoadingHorarios(true);
      try {
        const resposta = await api<{ horarios: HorarioLivre[] }>(
          `/prof-disponibilidade/profissional/${form.profissional_id}/horarios-livres?data=${form.date}`,
        );
        setHorarios(resposta.horarios);
        // Se o horário selecionado não está mais entre os disponíveis, limpa a seleção
        setForm((f) => {
          const aindaValido = resposta.horarios.some(
            (h) => h.horario === f.horario && h.disponivel,
          );
          return aindaValido ? f : { ...f, horario: "" };
        });
      } catch (e) {
        setToast(e instanceof Error ? e.message : "Erro ao buscar horários disponíveis");
        setHorarios([]);
      } finally {
        setLoadingHorarios(false);
      }
    })();
  }, [form.profissional_id, form.date]);

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  function update<K extends keyof AppointmentForm>(key: K, value: AppointmentForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  function navegarDias(direcao: -1 | 1) {
    setCursorDias((atual) => {
      const novo = new Date(atual);
      novo.setDate(atual.getDate() + direcao * QUANTIDADE_DIAS_VISIVEIS);
      return novo;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.paciente_id || !form.profissional_id) {
      notify("Selecione paciente e profissional");
      return;
    }
    if (!form.date) {
      notify("Selecione uma data disponível");
      return;
    }
    if (!form.horario) {
      notify("Selecione um horário disponível");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        paciente_id: Number(form.paciente_id),
        profissional_id: Number(form.profissional_id),
        data_hora: `${form.date} ${form.horario}:00`,
        status: "Agendada",
        modalidade: form.location,
        observacoes: form.serviceType,
      };
      await api("/consultas", { method: "POST", body: JSON.stringify(payload) });
      notify("Agendamento confirmado");
      setTimeout(() => navigate({ to: "/dashboard" }), 800);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao agendar");
    } finally {
      setSaving(false);
    }
  }

  // Profissional não marca consultas — só visualiza a própria agenda.
  const perfil = getUser()?.perfil;
  if (perfil && !podeGerenciarConsultas(perfil)) {
    return <AcessoRestrito mensagem="Seu perfil não pode marcar novas consultas." />;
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
            active
          />
          <NavLink to="/agenda" icon={<ClipboardList className="h-4 w-4" />} label="Agenda" />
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
        <header className="mb-5 flex items-center gap-3">
          <Link to="/dashboard" className="rounded-md p-1 text-slate-600 hover:bg-slate-200">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Marcar uma nova consulta</h1>
            <p className="text-sm text-slate-500">
              Preencha as informações para agendar e visualize a disponibilidade do profissional.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="grid gap-8 md:grid-cols-2">
            {/* Left: appointment fields */}
            <section>
              <h2 className="text-base font-semibold text-slate-900">Dados da Consulta</h2>
              <div className="mt-3 space-y-3">
                <SelectField
                  label="Paciente"
                  icon={<UserIcon className="h-4 w-4" />}
                  value={form.paciente_id}
                  options={pacientes.map((p) => ({ value: String(p.paciente_id), label: p.nome }))}
                  onChange={(v) => update("paciente_id", v)}
                  placeholder={loadingListas ? "Carregando..." : "Selecione um paciente"}
                />
                <SelectField
                  label="Profissional"
                  icon={<Stethoscope className="h-4 w-4" />}
                  value={form.profissional_id}
                  options={profissionais.map((p) => ({
                    value: String(p.profissional_id),
                    label: `${p.nome} - ${p.tipo}`,
                  }))}
                  onChange={(v) => update("profissional_id", v)}
                  placeholder={loadingListas ? "Carregando..." : "Selecione um profissional"}
                />
                <SelectField
                  label="Tipo de atendimento"
                  icon={<ClipboardIcon className="h-4 w-4" />}
                  value={form.serviceType}
                  options={SERVICES.map((s) => ({ value: s, label: s }))}
                  onChange={(v) => update("serviceType", v)}
                />
                <SelectField
                  label="Local"
                  icon={<MapPin className="h-4 w-4" />}
                  value={form.location}
                  options={LOCATIONS.map((l) => ({ value: l, label: l }))}
                  onChange={(v) => update("location", v)}
                />
              </div>
            </section>

            {/* Right: summary */}
            <section>
              <div className="rounded-2xl bg-indigo-50/60 p-5 ring-1 ring-indigo-100">
                <h2 className="text-base font-semibold text-slate-900">Resumo do agendamento</h2>
                <dl className="mt-4 space-y-4 text-sm">
                  <SummaryRow
                    icon={<UserIcon className="h-4 w-4" />}
                    label="Paciente"
                    value={
                      pacientes.find((p) => String(p.paciente_id) === form.paciente_id)?.nome ?? "—"
                    }
                  />
                  <SummaryRow
                    icon={<Stethoscope className="h-4 w-4" />}
                    label="Profissional"
                    value={
                      profissionais.find((p) => String(p.profissional_id) === form.profissional_id)
                        ?.nome ?? "—"
                    }
                  />
                  <SummaryRow
                    icon={<ClipboardIcon className="h-4 w-4" />}
                    label="Tipo de atendimento"
                    value={form.serviceType}
                  />
                  <SummaryRow
                    icon={<MapPin className="h-4 w-4" />}
                    label="Local"
                    value={form.location}
                  />
                  {form.date && (
                    <SummaryRow
                      icon={<CalendarDays className="h-4 w-4" />}
                      label="Data"
                      value={new Date(form.date).toLocaleDateString("pt-BR")}
                    />
                  )}
                  {form.horario && (
                    <SummaryRow
                      icon={<ClipboardIcon className="h-4 w-4" />}
                      label="Horário"
                      value={form.horario}
                    />
                  )}
                </dl>
              </div>
            </section>
          </div>

          {/* Date picker */}
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Escolha a Data</h2>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-300" />
                  Indisponível
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Disponível
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navegarDias(-1)}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50"
                aria-label="Dias anteriores"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-1 flex-wrap gap-2">
                {days.map((d) => {
                  const selected = form.date === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => update("date", d.iso)}
                      className={`flex h-20 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border text-sm transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-600 text-white shadow"
                          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                      }`}
                    >
                      <span className="text-xs font-medium uppercase">{d.weekday}</span>
                      <span className="text-lg font-bold">{d.day}</span>
                      <span
                        className={`text-[10px] ${selected ? "text-indigo-100" : "text-slate-400"}`}
                      >
                        {d.month}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => navegarDias(1)}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50"
                aria-label="Próximos dias"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Horários livres do profissional escolhido, no dia escolhido */}
            {form.date && (
              <div className="mt-4">
                {loadingHorarios ? (
                  <p className="text-sm text-slate-500">Carregando horários disponíveis...</p>
                ) : horarios.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Esse profissional não tem disponibilidade cadastrada para este dia.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                    {horarios.map((h) => {
                      const selecionado = form.horario === h.horario;
                      return (
                        <button
                          key={h.horario}
                          type="button"
                          disabled={!h.disponivel}
                          onClick={() => update("horario", h.horario)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm transition ${
                            selecionado
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : h.disponivel
                                ? "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                                : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300"
                          }`}
                        >
                          {h.horario}
                          <span
                            className={`inline-block h-1.5 w-1.5 rounded-full ${
                              selecionado
                                ? "bg-white"
                                : h.disponivel
                                  ? "bg-emerald-500"
                                  : "bg-slate-300"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate({ to: "/dashboard" })}
              className="rounded-lg border border-slate-300 bg-white px-6 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0b1020] px-6 py-2 text-sm font-medium text-white hover:bg-[#161c36] disabled:opacity-60"
            >
              {saving ? "Confirmando..." : "Confirmar Agendamento"}
            </button>
          </div>
        </form>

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

function SelectField({
  label,
  icon,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-2 text-xs font-medium text-slate-600">
        <span className="text-slate-500">{icon}</span>
        {label}
      </span>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-4 py-2.5 pr-9 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          {options.length === 0 && (
            <option value="">{placeholder ?? "Nenhuma opção disponível"}</option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    </label>
  );
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-white text-indigo-600 ring-1 ring-indigo-100">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-medium text-slate-500">{label}</dt>
        <dd className="truncate text-sm font-semibold text-slate-800">{value}</dd>
      </div>
    </div>
  );
}
