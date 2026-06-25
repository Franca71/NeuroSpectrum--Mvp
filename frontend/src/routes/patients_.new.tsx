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
  ArrowLeft,
  User as UserIcon,
  Calendar as CalendarIcon,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { api, clearToken, getToken, getUser } from "@/lib/api";
import { podeVerListaProfissionais, podeCriarOuEditarPacientes } from "@/lib/permissions";
import { AcessoRestrito } from "@/components/AcessoRestrito";

export const Route = createFileRoute("/patients/new")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Cadastrar Paciente" },
      { name: "description", content: "Cadastre um novo paciente na NeuroSpectrum." },
    ],
  }),
  component: NewPatient,
});

type PatientForm = {
  fullName: string;
  birthDate: string;
  email: string;
  cpf: string;
  phone: string;
  hasInsurance: "yes" | "no" | "";
  insuranceName: string;
  insuranceCard: string;
  insuranceValidity: string;
  guardianName: string;
  guardianBirthDate: string;
  guardianEmail: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianCpf: string;
};

const empty: PatientForm = {
  fullName: "",
  birthDate: "",
  email: "",
  cpf: "",
  phone: "",
  hasInsurance: "",
  insuranceName: "",
  insuranceCard: "",
  insuranceValidity: "",
  guardianName: "",
  guardianBirthDate: "",
  guardianEmail: "",
  guardianRelation: "",
  guardianPhone: "",
  guardianCpf: "",
};

function NewPatient() {
  const navigate = useNavigate();
  const [form, setForm] = useState<PatientForm>(empty);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  function update<K extends keyof PatientForm>(key: K, value: PatientForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName.trim()) {
      notify("Informe o nome do paciente");
      return;
    }
    if (!form.birthDate) {
      notify("Informe a data de nascimento");
      return;
    }
    if (!form.cpf.trim()) {
      notify("Informe o CPF do paciente");
      return;
    }
    setSaving(true);
    try {
      // Mapeia os campos do formulário para o formato esperado pelo backend
      // (tabela "paciente": nome, data_nascimento, cpf, telefone, email, endereco, convenio, num_convenio)
      const payload = {
        nome: form.fullName,
        data_nascimento: form.birthDate,
        cpf: form.cpf,
        telefone: form.phone || null,
        email: form.email || null,
        convenio: form.hasInsurance === "yes" ? form.insuranceName : null,
        num_convenio: form.hasInsurance === "yes" ? form.insuranceCard : null,
      };
      await api("/pacientes", { method: "POST", body: JSON.stringify(payload) });
      notify("Paciente cadastrado com sucesso");
      setTimeout(() => navigate({ to: "/dashboard" }), 800);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao cadastrar");
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    navigate({ to: "/dashboard" });
  }

  // Profissional não cadastra pacientes — só ADM e Secretária.
  const perfil = getUser()?.perfil;
  if (perfil && !podeCriarOuEditarPacientes(perfil)) {
    return <AcessoRestrito mensagem="Seu perfil não pode cadastrar novos pacientes." />;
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
          <NavLink to="/patients" icon={<Users className="h-4 w-4" />} label="Pacientes" active />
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
            <h1 className="text-2xl font-bold text-slate-900">Cadastrar Novo Paciente</h1>
            <p className="text-sm text-slate-500">
              Preencha as informações para realizar o cadastro do paciente
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="grid gap-8 md:grid-cols-2">
            {/* Personal data */}
            <section>
              <SectionTitle icon={<UserIcon className="h-4 w-4" />} label="Dados Pessoais" />
              <div className="mt-3 space-y-3">
                <Field
                  placeholder="Nome completo"
                  value={form.fullName}
                  onChange={(v) => update("fullName", v)}
                  required
                  maxLength={120}
                />
                <Field
                  placeholder="Data de nascimento"
                  type="date"
                  value={form.birthDate}
                  onChange={(v) => update("birthDate", v)}
                  icon={<CalendarIcon className="h-4 w-4 text-slate-400" />}
                  required
                />
                <Field
                  placeholder="E-mail"
                  type="email"
                  value={form.email}
                  onChange={(v) => update("email", v)}
                  maxLength={120}
                />
                <Field
                  placeholder="CPF"
                  value={form.cpf}
                  onChange={(v) => update("cpf", v)}
                  maxLength={14}
                  required
                />
                <Field
                  placeholder="Telefone"
                  value={form.phone}
                  onChange={(v) => update("phone", v)}
                  maxLength={20}
                />
              </div>

              <SectionTitle
                icon={<UserIcon className="h-4 w-4" />}
                label="Responsável"
                className="mt-6"
              />
              <div className="mt-3 space-y-3">
                <Field
                  placeholder="Nome completo"
                  value={form.guardianName}
                  onChange={(v) => update("guardianName", v)}
                  maxLength={120}
                />
                <Field
                  placeholder="Data de nascimento"
                  type="date"
                  value={form.guardianBirthDate}
                  onChange={(v) => update("guardianBirthDate", v)}
                />
                <Field
                  placeholder="E-mail"
                  type="email"
                  value={form.guardianEmail}
                  onChange={(v) => update("guardianEmail", v)}
                  maxLength={120}
                />
              </div>
            </section>

            {/* Right column */}
            <section>
              <h2 className="text-base font-semibold text-slate-900">Plano de Saúde</h2>
              <p className="mt-2 text-sm text-slate-600">Possui plano de saúde ?</p>
              <div className="mt-2 flex gap-4 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="insurance"
                    checked={form.hasInsurance === "yes"}
                    onChange={() => update("hasInsurance", "yes")}
                  />
                  Sim
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="insurance"
                    checked={form.hasInsurance === "no"}
                    onChange={() => update("hasInsurance", "no")}
                  />
                  Não
                </label>
              </div>
              <div className="mt-3 space-y-3">
                <Field
                  placeholder="Plano de saúde"
                  value={form.insuranceName}
                  onChange={(v) => update("insuranceName", v)}
                  disabled={form.hasInsurance !== "yes"}
                  maxLength={80}
                />
                <Field
                  placeholder="Número de carteirinha"
                  value={form.insuranceCard}
                  onChange={(v) => update("insuranceCard", v)}
                  disabled={form.hasInsurance !== "yes"}
                  maxLength={40}
                />
                <Field
                  placeholder="Validade"
                  type="date"
                  value={form.insuranceValidity}
                  onChange={(v) => update("insuranceValidity", v)}
                  disabled={form.hasInsurance !== "yes"}
                />
              </div>

              <div className="mt-[68px] space-y-3">
                <Field
                  placeholder="Grau de Parentesco"
                  value={form.guardianRelation}
                  onChange={(v) => update("guardianRelation", v)}
                  maxLength={40}
                />
                <Field
                  placeholder="Telefone"
                  value={form.guardianPhone}
                  onChange={(v) => update("guardianPhone", v)}
                  maxLength={20}
                />
                <Field
                  placeholder="CPF"
                  value={form.guardianCpf}
                  onChange={(v) => update("guardianCpf", v)}
                  maxLength={14}
                />
              </div>
            </section>
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-slate-300 bg-white px-6 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0b1020] px-6 py-2 text-sm font-medium text-white hover:bg-[#161c36] disabled:opacity-60"
            >
              {saving ? "Cadastrando..." : "Cadastrar"}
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

function SectionTitle({
  icon,
  label,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <h2
      className={`flex items-center gap-2 text-base font-semibold text-slate-900 ${className ?? ""}`}
    >
      <span className="text-slate-600">{icon}</span>
      {label}
    </h2>
  );
}

function Field({
  placeholder,
  value,
  onChange,
  type = "text",
  required,
  disabled,
  maxLength,
  icon,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
  icon?: React.ReactNode;
}) {
  return (
    <div className="relative">
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400"
      />
      {icon && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
          {icon}
        </span>
      )}
    </div>
  );
}
