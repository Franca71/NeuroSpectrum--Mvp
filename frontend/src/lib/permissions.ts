// Regras de visibilidade por perfil, espelhando exatamente o que o backend já
// aplica (middlewares/auth.js). Isso é só USABILIDADE — esconder o que a
// pessoa não pode usar, pra cada perfil entender claramente o que é seu.
// O controle de acesso real continua sendo o backend; nada aqui substitui isso.

export type Perfil = "ADMIN" | "SECRETARIA" | "PROFISSIONAL";

// Pacientes
export function podeVerListaPacientes(perfil?: Perfil) {
  // Todos veem (o profissional vê só os seus, filtrado pelo backend).
  return perfil === "ADMIN" || perfil === "SECRETARIA" || perfil === "PROFISSIONAL";
}
export function podeCriarOuEditarPacientes(perfil?: Perfil) {
  return perfil === "ADMIN" || perfil === "SECRETARIA";
}
export function podeExcluirPacientes(perfil?: Perfil) {
  return perfil === "ADMIN";
}

// Profissionais
export function podeVerListaProfissionais(perfil?: Perfil) {
  return perfil === "ADMIN" || perfil === "SECRETARIA";
}
export function podeGerenciarProfissionais(perfil?: Perfil) {
  // Cadastrar, editar, excluir/desabilitar — exclusivo do ADM.
  return perfil === "ADMIN";
}

// Consultas / Agenda
export function podeGerenciarConsultas(perfil?: Perfil) {
  // Marcar e remarcar consultas — ADM e Secretária.
  return perfil === "ADMIN" || perfil === "SECRETARIA";
}
export function podeExcluirConsultas(perfil?: Perfil) {
  return perfil === "ADMIN";
}

// Disponibilidade dos profissionais (os blocos de atendimento)
export function podeGerenciarDisponibilidade(perfil?: Perfil) {
  return perfil === "ADMIN";
}

export function rotuloPerfil(perfil?: Perfil): string {
  switch (perfil) {
    case "ADMIN":
      return "Administrador";
    case "SECRETARIA":
      return "Secretária";
    case "PROFISSIONAL":
      return "Profissional";
    default:
      return "—";
  }
}
