// Simple API helper for the NeuroSpectrum backend.
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("auth_token");
}

export function getUser(): {
  administrador_id?: number;
  profissional_id?: number;
  perfil?: "ADMIN" | "SECRETARIA" | "PROFISSIONAL";
  nome: string;
  email: string;
} | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("auth_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
  }
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { erro?: string; message?: string };
  if (!res.ok) {
    throw new Error(
      (data as { erro?: string; message?: string })?.erro ??
        (data as { erro?: string; message?: string })?.message ??
        `Erro ${res.status}`,
    );
  }
  return data as T;
}
