import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/login")({
  // O perfil escolhido na tela inicial chega como ?perfil=... e serve só de
  // contexto visual: quem decide o acesso de verdade é o backend, a partir das
  // credenciais (em qual tabela o e-mail está). Por isso o login é o mesmo para todos.
  validateSearch: (search: Record<string, unknown>): { perfil?: string } => ({
    perfil: typeof search.perfil === "string" ? search.perfil : undefined,
  }),
  head: () => ({
    meta: [
      { title: "NeuroSpectrum - Entrar" },
      { name: "description", content: "Acesse sua conta NeuroSpectrum." },
    ],
  }),
  component: LoginPage,
});

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

const PERFIL_LABEL: Record<string, string> = {
  profissional: "Profissional",
  secretaria: "Secretária",
  administrador: "Administrador",
};

function LoginPage() {
  const navigate = useNavigate();
  const { perfil } = Route.useSearch();
  const label = perfil ? PERFIL_LABEL[perfil] : undefined;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // O backend espera "senha" (em português), não "password"
        body: JSON.stringify({ email, senha: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.erro ?? data?.message ?? "Falha ao entrar");
      if (data?.token) localStorage.setItem("auth_token", data.token);
      if (data?.administrador) {
        localStorage.setItem("auth_user", JSON.stringify(data.administrador));
      }
      setMessage({ type: "success", text: "Login realizado com sucesso!" });
      navigate({ to: "/dashboard" });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Erro desconhecido" });
    } finally {
      setLoading(false);
    }
  }

  function handleForgot() {
    window.location.href = "/forgot-password";
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-500 via-violet-500 to-indigo-600 px-4 py-10">
      <DecorativeBackground />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        {/* Voltar para a escolha de perfil */}
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Escolher outro perfil
        </Link>

        <header className="mb-6 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            <Logo className="h-10 w-10" />
            <h1 className="text-2xl font-bold text-slate-900">NeuroSpectrum</h1>
          </div>
          {label ? (
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
              Acesso de {label}
            </span>
          ) : (
            <p className="text-sm font-semibold text-slate-700">Bem-vindo ao NeuroSpectrum</p>
          )}
        </header>

        <form onSubmit={handleLogin} className="space-y-3">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 focus-within:border-indigo-500 focus-within:bg-white">
            <Mail className="h-5 w-5 text-indigo-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail"
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              autoComplete="email"
            />
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 focus-within:border-indigo-500 focus-within:bg-white">
            <Lock className="h-5 w-5 text-indigo-500" />
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha"
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="text-slate-500 hover:text-slate-700"
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleForgot}
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              Esqueci minha senha
            </button>
          </div>

          {message && (
            <div
              className={`rounded-lg px-3 py-2 text-sm ${
                message.type === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
              }`}
            >
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-3 text-base font-semibold text-white shadow-md transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>

        {/* As contas são criadas pelo administrador dentro do sistema — sem auto-cadastro. */}
        <p className="mt-5 text-center text-xs text-slate-500">
          Não tem acesso? Fale com o administrador da clínica.
        </p>
      </div>
    </main>
  );
}

// Formas e ícones soltos ao fundo, decorando a tela de login (puramente visual).
function DecorativeBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-10 top-10 h-40 w-40 rounded-full bg-white/10" />
      <div className="absolute left-1/4 top-0 h-24 w-24 rounded-full bg-white/10" />
      <div className="absolute -right-16 top-1/3 h-56 w-56 rounded-full bg-white/10" />
      <div className="absolute bottom-0 left-10 h-32 w-32 rounded-full bg-white/10" />
      <div className="absolute -bottom-10 right-1/4 h-48 w-48 rounded-full bg-white/10" />
    </div>
  );
}
