import { z } from 'zod';

const hojeISO = () => {
  const hoje = new Date();
  const yyyy = hoje.getFullYear();
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  const dd = String(hoje.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const schemaCadastro = z.object({
  nome: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(120),
  email: z.string().email('E-mail inválido').toLowerCase(),
  senha: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
  perfil: z.enum([
    'fazendeiro',
    'funcionario',
    'administrador',
    'gerente_financeiro',
    'estoquista',
  ]),
  nome_fazenda: z.string().max(120).optional(),
});

export const schemaLogin = z.object({
  email: z.string().email('E-mail inválido').toLowerCase(),
  senha: z.string().min(1, 'Senha é obrigatória'),
});

export const schemaFuncionario = z.object({
  nome: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(120),
  email: z.string().email('E-mail inválido').toLowerCase(),
  senha: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
  cargo: z.string().max(80).optional(),
  telefone: z.string().max(30).optional(),
});

export const schemaTarefa = z.object({
  titulo: z.string().min(1, 'Título é obrigatório').max(150),
  descricao: z.string().min(1, 'Descrição é obrigatória'),
  prazo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Prazo deve estar no formato YYYY-MM-DD')
    .refine((d) => d >= hojeISO(), 'Prazo não pode estar no passado'),
  responsavelId: z.coerce.number().int().positive('responsavelId deve ser inteiro positivo'),
});

export type CadastroInput = z.infer<typeof schemaCadastro>;
export type LoginInput = z.infer<typeof schemaLogin>;
export type FuncionarioInput = z.infer<typeof schemaFuncionario>;
export type TarefaInput = z.infer<typeof schemaTarefa>;
