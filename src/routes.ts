import { Request, Response, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db';
import {
  autenticar,
  exigirPerfilFazendeiro,
  verificarFazendaDoUsuario,
} from './middleware';
import {
  schemaCadastro,
  schemaLogin,
  schemaFuncionario,
  schemaTarefa,
  CadastroInput,
  LoginInput,
  FuncionarioInput,
  TarefaInput,
} from './validators';

const router = Router();
const SALT_ROUNDS = 10;

function mapearErroPostgres(erro: unknown): { status: number; mensagem: string } {
  const pg = erro as { code?: string; detail?: string; constraint?: string };

  switch (pg.code) {
    case '23505':
      return { status: 409, mensagem: 'Registro já existe (duplicidade)' };
    case '42501':
      return { status: 403, mensagem: 'Acesso negado' };
    case '23514':
      return { status: 422, mensagem: 'Restrição de negócio violada' };
    default:
      return { status: 500, mensagem: 'Erro interno do servidor' };
  }
}

router.post('/auth/cadastro', async (req: Request, res: Response) => {
  let dados: CadastroInput;

  try {
    dados = schemaCadastro.parse(req.body);
  } catch (erro: unknown) {
    const zErr = erro as { issues?: Array<{ message: string; path: string[] }> };
    const mensagens = zErr.issues?.map((i) => `${i.path.join('.')}: ${i.message}`) ?? [];
    res.status(400).json({ erro: 'Dados inválidos', detalhes: mensagens });
    return;
  }

  try {
    const senhaHash = await bcrypt.hash(dados.senha, SALT_ROUNDS);

    const usuarioResultado = await pool.query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nome, email, perfil, criado_em`,
      [dados.nome, dados.email, senhaHash, dados.perfil]
    );

    const usuario = usuarioResultado.rows[0];

    let fazendaId: number | null = null;

    if (dados.perfil === 'fazendeiro' && dados.nome_fazenda) {
      const fazendaResultado = await pool.query(
        `INSERT INTO fazendas (nome, fazendeiro_id) VALUES ($1, $2) RETURNING id`,
        [dados.nome_fazenda, usuario.id]
      );
      fazendaId = fazendaResultado.rows[0].id;
    } else if (dados.perfil !== 'fazendeiro') {
      fazendaId = await verificarFazendaDoUsuario(usuario.id);
    }

    res.status(201).json({
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
        criado_em: usuario.criado_em,
      },
      fazenda_id: fazendaId,
    });
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.post('/auth/login', async (req: Request, res: Response) => {
  let dados: LoginInput;

  try {
    dados = schemaLogin.parse(req.body);
  } catch (erro: unknown) {
    const zErr = erro as { issues?: Array<{ message: string }> };
    const mensagens = zErr.issues?.map((i) => i.message) ?? [];
    res.status(400).json({ erro: 'Dados inválidos', detalhes: mensagens });
    return;
  }

  try {
    const resultado = await pool.query(
      'SELECT id, nome, email, senha_hash, perfil FROM usuarios WHERE email = $1',
      [dados.email]
    );

    if (resultado.rows.length === 0) {
      res.status(401).json({ erro: 'E-mail ou senha inválidos' });
      return;
    }

    const usuario = resultado.rows[0];

    const senhaValida = await bcrypt.compare(dados.senha, usuario.senha_hash);

    if (!senhaValida) {
      res.status(401).json({ erro: 'E-mail ou senha inválidos' });
      return;
    }

    const secreto = process.env.JWT_SECRET;

    if (!secreto) {
      res.status(500).json({ erro: 'JWT_SECRET não configurado' });
      return;
    }

    const token = jwt.sign(
      { sub: usuario.id, email: usuario.email, perfil: usuario.perfil },
      secreto,
      { expiresIn: process.env.JWT_EXPIRES_IN ?? '7d' } as jwt.SignOptions
    );

    res.json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
      },
    });
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.get('/auth/me', autenticar, async (req: Request, res: Response) => {
  try {
    const resultado = await pool.query(
      `SELECT u.id, u.nome, u.email, u.perfil, u.criado_em,
              f.id AS fazenda_id, f.nome AS fazenda_nome
       FROM usuarios u
       LEFT JOIN funcionarios fu ON fu.usuario_id = u.id
       LEFT JOIN fazendas f ON f.id = fu.fazenda_id
       WHERE u.id = $1`,
      [req.usuario?.sub]
    );

    if (resultado.rows.length === 0) {
      res.status(404).json({ erro: 'Usuário não encontrado' });
      return;
    }

    const usuario = resultado.rows[0];

    res.json({
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil,
      criado_em: usuario.criado_em,
      fazenda: usuario.fazenda_id
        ? { id: usuario.fazenda_id, nome: usuario.fazenda_nome }
        : null,
    });
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.post('/funcionarios', autenticar, exigirPerfilFazendeiro, async (req: Request, res: Response) => {
  let dados: FuncionarioInput;

  try {
    dados = schemaFuncionario.parse(req.body);
  } catch (erro: unknown) {
    const zErr = erro as { issues?: Array<{ message: string }> };
    const mensagens = zErr.issues?.map((i) => i.message) ?? [];
    res.status(400).json({ erro: 'Dados inválidos', detalhes: mensagens });
    return;
  }

  try {
    const senhaHash = await bcrypt.hash(dados.senha, SALT_ROUNDS);

    const resultado = await pool.query(
      `SELECT cadastrar_funcionario($1, $2, $3, $4, $5, $6) AS id`,
      [req.usuario?.sub, dados.nome, dados.email, senhaHash, dados.cargo ?? null, dados.telefone ?? null]
    );

    res.status(201).json({
      usuario: { id: resultado.rows[0].id, nome: dados.nome, email: dados.email, perfil: 'funcionario' },
    });
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.get('/funcionarios', autenticar, exigirPerfilFazendeiro, async (_req: Request, res: Response) => {
  try {
    const resultado = await pool.query(
      `SELECT funcionario_id AS id, nome, email, cargo, criado_em
       FROM vw_funcionarios_fazenda
       ORDER BY criado_em DESC`
    );

    res.json(resultado.rows);
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.post('/tarefas', autenticar, exigirPerfilFazendeiro, async (req: Request, res: Response) => {
  let dados: TarefaInput;

  try {
    dados = schemaTarefa.parse(req.body);
  } catch (erro: unknown) {
    const zErr = erro as { issues?: Array<{ message: string }> };
    const mensagens = zErr.issues?.map((i) => i.message) ?? [];
    res.status(400).json({ erro: 'Dados inválidos', detalhes: mensagens });
    return;
  }

  try {
    const resultado = await pool.query(
      `SELECT criar_tarefa($1, $2, $3, $4, $5) AS id`,
      [req.usuario?.sub, dados.titulo, dados.descricao, dados.prazo, dados.responsavelId]
    );

    res.status(201).json({
      id: resultado.rows[0].id,
      titulo: dados.titulo,
      descricao: dados.descricao,
      prazo: dados.prazo,
      criador_id: req.usuario?.sub,
      responsavel_id: dados.responsavelId,
      status: 'pendente',
    });
  } catch (erro: unknown) {
    console.error('ERRO TAREFAS:', erro);
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem, detalhes: String(erro) });
  }
});

router.get('/tarefas', autenticar, async (_req: Request, res: Response) => {
  try {
    const resultado = await pool.query(
      `SELECT * FROM vw_tarefas_detalhe ORDER BY criado_em DESC`
    );

    res.json(resultado.rows);
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

router.get('/notificacoes', autenticar, async (req: Request, res: Response) => {
  try {
    const resultado = await pool.query(
      `SELECT n.id, n.mensagem, n.lida, n.criada_em,
              t.id AS tarefa_id, t.titulo AS tarefa_titulo
       FROM notificacoes n
       LEFT JOIN tarefas t ON t.id = n.tarefa_id
       WHERE n.usuario_id = $1
       ORDER BY n.criada_em DESC`,
      [req.usuario?.sub]
    );

    res.json(resultado.rows);
  } catch (erro: unknown) {
    const { status, mensagem } = mapearErroPostgres(erro);
    res.status(status).json({ erro: mensagem });
  }
});

export default router;
