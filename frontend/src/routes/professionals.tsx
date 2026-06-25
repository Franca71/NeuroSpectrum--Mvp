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
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { api, clearToken, getToken, getUser } from "@/lib/api";
import { podeVerListaProfissionais, podeGerenciarProfissionais } from "@/lib/permissions";
import { AcessoRestrito } from "@/components/AcessoRestrito";

export const Route = createFileRoute("/professionals")({
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Profissionais" },
      {
        name: "description",
        content: "Visualize e gerencie os profissionais cadastrados na clínica.",
      },
    ],
  }),
  component: ProfessionalsList,
});

type Profissional = {
  profissional_id: number;
  nome: string;
  cpf: string;
  crm_crp: string;
  tipo: string;
  telefone: string | null;
  email: string | null;
  email_acesso: string;
  atende_online: number;
  ativo: number;
};

function iniciais(nome: string): string {
  return nome.trim().charAt(0).toUpperCase() || "?";
}

const AVATAR_COLORS = ["bg-indigo-500", "bg-green-500", "bg-amber-500", "bg-rose-500", "bg-sky-500"];
function corAvatar(id: number): string {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function ProfessionalsList() {
  const navigate = useNavigate();
  const [lista, setLista] = useState<Profissional[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [editando, setEditando] = useState<Profissional | null>(null);
  const [excluindo, setExcluindo] = useState<Profissional | null>(null);

  // Só o ADMIN pode editar/excluir (o backend também garante isso — aqui é só usabilidade).
  const perfil = getUser()?.perfil;
  const podeGerenciar = podeGerenciarProfissionais(perfil);

  useEffect(() => {
    if (!getToken()) navigate({ to: "/" });
  }, [navigate]);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    setLoading(true);
    try {
      const data = await api<Profissional[]>("/profissionais");
      setLista(data);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao carregar profissionais");
    } finally {
      setLoading(false);
    }
  }

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  function handleLogout() {
    clearToken();
    navigate({ to: "/" });
  }

  async function confirmarExclusao() {
    if (!excluindo) return;
    try {
      await api(`/profissionais/${excluindo.profissional_id}`, { method: "DELETE" });
      notify("Profissional excluído com sucesso");
      setExcluindo(null);
      carregar();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao excluir profissional");
    }
  }

  const filtrados = lista.filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase()));
  const ativos = lista.filter((p) => p.ativo).length;

  // Profissional não acessa a lista de colegas — só a própria agenda/pacientes.
  if (perfil && !podeVerListaProfissionais(perfil)) {
    return <AcessoRestrito mensagem="Seu perfil não tem acesso à lista de profissionais." />;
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
          <NavLink icon={<Home className="h-4 w-4" />} label="Início" to="/dashboard" />
          <NavLink icon={<Users className="h-4 w-4" />} label="Pacientes" to="/patients" />
          <NavLink
            icon={<Stethoscope className="h-4 w-4" />}
            label="Profissionais"
            to="/professionals"
            active
          />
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
            <h1 className="text-2xl font-bold text-slate-900">Profissionais</h1>
            <p className="text-sm text-slate-500">
              Visualize e gerencie os profissionais cadastrados na clínica.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar profissionais"
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </header>

        {/* Stat cards */}
        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:max-w-xl">
          <StatCard
            icon={<Stethoscope className="h-6 w-6 text-indigo-600" />}
            value={lista.length}
            label="Total de profissionais cadastrados"
          />
          <StatCard
            icon={<Users className="h-6 w-6 text-indigo-600" />}
            value={ativos}
            label="Profissionais ativos"
          />
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-end">
            {podeGerenciar && (
              <button
                onClick={() => navigate({ to: "/professionals/new" })}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> Novo Profissional
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Profissional</th>
                  <th className="py-2 pr-3">Categoria</th>
                  <th className="py-2 pr-3">Registro</th>
                  <th className="py-2 pr-3">Contato</th>
                  <th className="py-2 pr-3">Status</th>
                  {podeGerenciar && <th className="py-2 pr-3">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((p) => (
                  <tr key={p.profissional_id}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold text-white ${corAvatar(
                            p.profissional_id,
                          )}`}
                        >
                          {iniciais(p.nome)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{p.nome}</div>
                          <div className="text-xs text-slate-500">
                            ID: {String(p.profissional_id).padStart(5, "0")}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-700">{p.tipo || "—"}</td>
                    <td className="py-3 pr-3 text-slate-700">{p.crm_crp || "—"}</td>
                    <td className="py-3 pr-3 text-slate-700">
                      <div>{p.email || p.email_acesso}</div>
                      {p.telefone && <div className="text-xs text-slate-400">{p.telefone}</div>}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          p.ativo
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    {podeGerenciar && (
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setEditando(p)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                            aria-label="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setExcluindo(p)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            aria-label="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {!loading && filtrados.length === 0 && (
                  <tr>
                    <td colSpan={podeGerenciar ? 6 : 5} className="py-8 text-center text-sm text-slate-500">
                      Nenhum profissional encontrado.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={podeGerenciar ? 6 : 5} className="py-8 text-center text-sm text-slate-500">
                      Carregando profissionais...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {toast && (
          <div className="fixed bottom-6 right-6 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </main>

      {editando && (
        <EditarProfissionalModal
          profissional={editando}
          onClose={() => setEditando(null)}
          onSaved={() => {
            setEditando(null);
            notify("Profissional atualizado com sucesso");
            carregar();
          }}
          onError={(msg) => notify(msg)}
        />
      )}

      {excluindo && (
        <ConfirmarExclusaoModal
          nome={excluindo.nome}
          onCancel={() => setExcluindo(null)}
          onConfirm={confirmarExclusao}
        />
      )}
    </div>
  );
}

function EditarProfissionalModal({
  profissional,
  onClose,
  onSaved,
  onError,
}: {
  profissional: Profissional;
  onClose: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [nome, setNome] = useState(profissional.nome);
  const [tipo, setTipo] = useState(profissional.tipo ?? "");
  const [crmCrp, setCrmCrp] = useState(profissional.crm_crp ?? "");
  const [telefone, setTelefone] = useState(profissional.telefone ?? "");
  const [email, setEmail] = useState(profissional.email ?? "");
  const [ativo, setAtivo] = useState(Boolean(profissional.ativo));
  const [saving, setSaving] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/profissionais/${profissional.profissional_id}`, {
        method: "PUT",
        body: JSON.stringify({
          nome,
          tipo,
          crm_crp: crmCrp,
          telefone: telefone || null,
          email: email || null,
          ativo: ativo ? 1 : 0,
        }),
      });
      onSaved();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Erro ao salvar alterações");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Editar Profissional</h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={salvar} className="space-y-3">
          <ModalField label="Nome completo" value={nome} onChange={setNome} required />
          <ModalField label="Categoria profissional" value={tipo} onChange={setTipo} />
          <ModalField label="CRM/CRP" value={crmCrp} onChange={setCrmCrp} />
          <ModalField label="Telefone" value={telefone} onChange={setTelefone} />
          <ModalField label="E-mail" type="email" value={email} onChange={setEmail} />

          <label className="flex items-center gap-2 pt-1 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Profissional ativo (desmarque para desabilitar o acesso)
          </label>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </form>
      </div>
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
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
      />
    </label>
  );
}

function ConfirmarExclusaoModal({
  nome,
  onCancel,
  onConfirm,
}: {
  nome: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-bold text-slate-900">Excluir profissional?</h2>
        <p className="mt-2 text-sm text-slate-600">
          Tem certeza que deseja excluir <strong>{nome}</strong>? Essa ação não pode ser desfeita.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Excluir
          </button>
        </div>
      </div>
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
