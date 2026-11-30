export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: string;
  criado_em: string;
  fazenda: { id: number; nome: string } | null;
}

export interface Funcionario {
  id: number;
  cargo: string | null;
  telefone: string | null;
  criado_em: string;
  usuario_id: number;
  nome: string;
  email: string;
}

export interface Tarefa {
  id: number;
  titulo: string;
  descricao: string;
  prazo: string;
  responsavel_id: number;
  fazenda_id: number;
  status: string;
  criado_em: string;
  responsavel_nome: string;
}

export interface Notificacao {
  id: number;
  mensagem: string;
  lida: boolean;
  criada_em: string;
  tarefa_id: number | null;
  tarefa_titulo: string | null;
}

export interface AuthResponse {
  token: string;
  usuario: Usuario;
}
