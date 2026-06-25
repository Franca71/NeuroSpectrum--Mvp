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
  ArrowLeft,
  User as UserIcon,
  Calendar as CalendarIcon,
  Stethoscope,
  KeyRound,
  Pencil,
  Trash2,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { api, clearToken, getToken, getUser } from "@/lib/api";
import { podeGerenciarProfissionais } from "@/lib/permissions";
import { AcessoRestrito } from "@/components/AcessoRestrito";

export const Route = createFileRoute("/professionals/new")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Cadastrar Profissional" },
      { name: "description", content: "Cadastre um novo profissional na NeuroSpectrum." },
    ],
  }),
  component: NewProfessional,
});

const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab"] as const;
const DIA_LABEL: Record<(typeof DIAS_SEMANA)[number], string> = {
  Seg: "Segunda",
  Ter: "Terça",
  Qua: "Quarta",
  Qui: "Quinta",
  Sex: "Sexta",
  Sab: "Sábado",
};

type Bloco = {
  id: string; // só visual, pra controlar a lista no front
  dias_semana: string[]; // nomes completos em português, como o backend espera
  hora_inicio: string;
  hora_fim: string;
};

type ProfessionalForm = {
  nome: string;
  data_nascimento: string;
  email: string;
  cpf: string;
  telefone: string;
  tipo: string;
  formacao_academica: string;
  crm_crp: string;
  ano_conclusao: string;
  atende_online: boolean;
  email_acesso: string;
  senha: string;
};

const empty: ProfessionalForm = {
  nome: "",
  data_nascimento: "",
  email: "",
  cpf: "",
  telefone: "",
  tipo: "",
  formacao_academica: "",
  crm_crp: "",
  ano_conclusao: "",
  atende_online: false,
  email_acesso: "",
  senha: "",
};

function NewProfessional() {
  const navigate = useNavigate();
  // O ADM escolhe se está cadastrando um profissional de saúde ou uma secretária.
  const [tipoCadastro, setTipoCadastro] = useState<"profissional" | "secretaria">("profissional");
  const [form, setForm] = useState<ProfessionalForm>(empty);
  const [diasSelecionados, setDiasSelecionados] = useState<Set<string>>(new Set());
  const [horaInicio, setHoraInicio] = useState("08:00");
  const [horaFim, setHoraFim] = useState("18:00");
  const [blocos, setBlocos] = useState<Bloco[]>([]);
  const [editandoBlocoId, setEditandoBlocoId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  function update<K extends keyof ProfessionalForm>(key: K, value: ProfessionalForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  function toggleDia(dia: string) {
    setDiasSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(dia)) novo.delete(dia);
      else novo.add(dia);
      return novo;
    });
  }

  function handleAdicionarBloco() {
    if (diasSelecionados.size === 0) {
      notify("Selecione ao menos um dia da semana");
      return;
    }
    if (!horaInicio || !horaFim) {
      notify("Informe o horário de início e fim");
      return;
    }
    if (horaInicio >= horaFim) {
      notify("O horário final precisa ser depois do inicial");
      return;
    }

    const diasCompletos = DIAS_SEMANA.filter((d) => diasSelecionados.has(d)).map(
      (d) => DIA_LABEL[d],
    );

    if (editandoBlocoId) {
      setBlocos((lista) =>
        lista.map((b) =>
          b.id === editandoBlocoId
            ? { ...b, dias_semana: diasCompletos, hora_inicio: horaInicio, hora_fim: horaFim }
            : b,
        ),
      );
      setEditandoBlocoId(null);
    } else {
      setBlocos((lista) => [
        ...lista,
        {
          id: crypto.randomUUID(),
          dias_semana: diasCompletos,
          hora_inicio: horaInicio,
          hora_fim: horaFim,
        },
      ]);
    }

    setDiasSelecionados(new Set());
    setHoraInicio("08:00");
    setHoraFim("18:00");
  }

  function handleEditarBloco(bloco: Bloco) {
    const abreviacoes = DIAS_SEMANA.filter((d) => bloco.dias_semana.includes(DIA_LABEL[d]));
    setDiasSelecionados(new Set(abreviacoes));
    setHoraInicio(bloco.hora_inicio);
    setHoraFim(bloco.hora_fim);
    setEditandoBlocoId(bloco.id);
  }

  function handleRemoverBloco(id: string) {
    setBlocos((lista) => lista.filter((b) => b.id !== id));
    if (editandoBlocoId === id) {
      setEditandoBlocoId(null);
      setDiasSelecionados(new Set());
    }
  }

  function handleCancel() {
    navigate({ to: "/dashboard" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Validações comuns aos dois tipos
    if (!form.nome.trim()) {
      notify("Informe o nome");
      return;
    }
    if (!form.cpf.trim()) {
      notify("Informe o CPF");
      return;
    }
    if (!form.email_acesso.trim() || !form.senha.trim()) {
      notify("Informe o e-mail de acesso e a senha");
      return;
    }

    // ----- SECRETÁRIA: cria um login de staff na tabela administrador -----
    if (tipoCadastro === "secretaria") {
      setSaving(true);
      try {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            nome: form.nome,
            cpf: form.cpf,
            email: form.email_acesso, // este e-mail é o login da secretária
            senha: form.senha,
            telefone: form.telefone || null,
            perfil: "SECRETARIA",
          }),
        });
        notify("Secretária cadastrada com sucesso");
        setTimeout(() => navigate({ to: "/dashboard" }), 800);
      } catch (e) {
        notify(e instanceof Error ? e.message : "Erro ao cadastrar secretária");
      } finally {
        setSaving(false);
      }
      return;
    }

    // ----- PROFISSIONAL DE SAÚDE: fluxo original -----
    if (!form.crm_crp.trim()) {
      notify("Informe o número de registro (CRM/CRP)");
      return;
    }
    if (!form.tipo.trim()) {
      notify("Informe a categoria profissional");
      return;
    }

    setSaving(true);
    try {
      // 1. Cria o profissional (tabela "profissional")
      const payload = {
        nome: form.nome,
        data_nascimento: form.data_nascimento || null,
        cpf: form.cpf,
        crm_crp: form.crm_crp,
        tipo: form.tipo,
        formacao_academica: form.formacao_academica || null,
        ano_conclusao: form.ano_conclusao ? Number(form.ano_conclusao) : null,
        telefone: form.telefone || null,
        email: form.email || null,
        atende_online: form.atende_online ? 1 : 0,
        email_acesso: form.email_acesso,
        senha: form.senha,
      };
      const profissionalCriado = await api<{ profissional_id: number }>("/profissionais", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      // 2. Se já marcou blocos de disponibilidade, cria todos de uma vez
      if (blocos.length > 0) {
        await api("/prof-disponibilidade/lote", {
          method: "POST",
          body: JSON.stringify({
            profissional_id: profissionalCriado.profissional_id,
            blocos: blocos.map((b) => ({
              dias_semana: b.dias_semana,
              hora_inicio: b.hora_inicio,
              hora_fim: b.hora_fim,
            })),
          }),
        });
      }

      notify("Profissional cadastrado com sucesso");
      setTimeout(() => navigate({ to: "/dashboard" }), 800);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao cadastrar profissional");
    } finally {
      setSaving(false);
    }
  }

  // Só o ADM cadastra profissionais e secretárias — escondemos a página
  // inteira pros outros perfis, em vez de deixar chegar até o 403 do backend.
  const perfil = getUser()?.perfil;
  if (perfil && !podeGerenciarProfissionais(perfil)) {
    return (
      <AcessoRestrito mensagem="Apenas o administrador pode cadastrar profissionais e secretárias." />
    );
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
            <h1 className="text-2xl font-bold text-slate-900">
              {tipoCadastro === "secretaria"
                ? "Cadastrar Nova Secretária"
                : "Cadastrar Novo Profissional"}
            </h1>
            <p className="text-sm text-slate-500">
              {tipoCadastro === "secretaria"
                ? "Preencha os dados e o acesso da secretária"
                : "Preencha as informações para realizar o cadastro do profissional"}
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm">
          {/* Tipo de cadastro: o ADM escolhe quem está adicionando */}
          <div className="mb-6">
            <p className="mb-2 text-sm font-medium text-slate-700">Tipo de cadastro</p>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setTipoCadastro("profissional")}
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  tipoCadastro === "profissional"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Profissional de saúde
              </button>
              <button
                type="button"
                onClick={() => setTipoCadastro("secretaria")}
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  tipoCadastro === "secretaria"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Secretária
              </button>
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {/* Left column */}
            <div className="space-y-6">
              <section>
                <SectionTitle icon={<UserIcon className="h-4 w-4" />} label="Dados Pessoais" />
                <div className="mt-3 space-y-3">
                  <Field
                    placeholder="Nome completo"
                    value={form.nome}
                    onChange={(v) => update("nome", v)}
                    required
                    maxLength={120}
                  />
                  {tipoCadastro === "profissional" && (
                    <>
                      <Field
                        placeholder="Data de nascimento"
                        type="date"
                        value={form.data_nascimento}
                        onChange={(v) => update("data_nascimento", v)}
                        icon={<CalendarIcon className="h-4 w-4 text-slate-400" />}
                      />
                      <Field
                        placeholder="E-mail"
                        type="email"
                        value={form.email}
                        onChange={(v) => update("email", v)}
                        maxLength={120}
                      />
                    </>
                  )}
                  <Field
                    placeholder="CPF"
                    value={form.cpf}
                    onChange={(v) => update("cpf", v)}
                    maxLength={14}
                    required
                  />
                  <Field
                    placeholder="Telefone"
                    value={form.telefone}
                    onChange={(v) => update("telefone", v)}
                    maxLength={20}
                  />
                </div>
              </section>

              {tipoCadastro === "profissional" && (
                <section>
                  <SectionTitle
                    icon={<Stethoscope className="h-4 w-4" />}
                    label="Dados Profissionais"
                  />
                <div className="mt-3 space-y-3">
                  <Field
                    placeholder="Categoria Profissional (ex: Psicólogo, Psiquiatra)"
                    value={form.tipo}
                    onChange={(v) => update("tipo", v)}
                    required
                    maxLength={50}
                  />
                  <Field
                    placeholder="Formação Acadêmica"
                    value={form.formacao_academica}
                    onChange={(v) => update("formacao_academica", v)}
                    maxLength={150}
                  />
                  <Field
                    placeholder="Número de registro (CRM/CRP)"
                    value={form.crm_crp}
                    onChange={(v) => update("crm_crp", v)}
                    required
                    maxLength={30}
                  />
                  <Field
                    placeholder="Ano de conclusão"
                    type="number"
                    value={form.ano_conclusao}
                    onChange={(v) => update("ano_conclusao", v)}
                  />
                </div>
              </section>
              )}
            </div>

            {/* Right column */}
            <div className="space-y-6">
              {tipoCadastro === "profissional" && (
                <section>
                  <SectionTitle icon={<CalendarIcon className="h-4 w-4" />} label="Disponibilidade" />
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-600">
                      Dia da semana disponíveis
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {DIAS_SEMANA.map((dia) => (
                        <button
                          key={dia}
                          type="button"
                          onClick={() => toggleDia(dia)}
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                            diasSelecionados.has(dia)
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {dia}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-600">
                      Horário de atendimento
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">Das</span>
                      <input
                        type="time"
                        value={horaInicio}
                        onChange={(e) => setHoraInicio(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                      />
                      <span className="text-xs text-slate-500">Até</span>
                      <input
                        type="time"
                        value={horaFim}
                        onChange={(e) => setHoraFim(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                      />
                      <button
                        type="button"
                        onClick={handleAdicionarBloco}
                        className="ml-auto rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        {editandoBlocoId ? "Salvar" : "Adicionar"}
                      </button>
                    </div>
                  </div>

                  {blocos.length > 0 && (
                    <ul className="space-y-1.5">
                      {blocos.map((b) => (
                        <li
                          key={b.id}
                          className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                        >
                          <span className="text-slate-700">
                            <span className="font-medium text-slate-900">
                              {b.dias_semana.map((d) => d.slice(0, 3)).join("/")}
                            </span>{" "}
                            · {b.hora_inicio} - {b.hora_fim}
                          </span>
                          <span className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditarBloco(b)}
                              className="rounded-md p-1 text-indigo-600 hover:bg-indigo-100"
                              aria-label="Editar bloco"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoverBloco(b.id)}
                              className="rounded-md p-1 text-red-600 hover:bg-red-100"
                              aria-label="Remover bloco"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.atende_online}
                      onChange={(e) => update("atende_online", e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Atende Online
                  </label>
                </div>
              </section>
              )}

              <section>
                <SectionTitle icon={<KeyRound className="h-4 w-4" />} label="Dados de Acesso" />
                <div className="mt-3 space-y-3">
                  <Field
                    placeholder="E-mail de acesso"
                    type="email"
                    value={form.email_acesso}
                    onChange={(v) => update("email_acesso", v)}
                    required
                    maxLength={100}
                  />
                  <Field
                    placeholder="Senha Temporária"
                    type="password"
                    value={form.senha}
                    onChange={(v) => update("senha", v)}
                    required
                    maxLength={50}
                  />
                  <p className="text-xs text-slate-400">
                    {tipoCadastro === "secretaria"
                      ? "A secretária usará este e-mail e senha para acessar o sistema."
                      : "O profissional poderá usar este e-mail e senha para acessar o sistema."}
                  </p>
                </div>
              </section>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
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
