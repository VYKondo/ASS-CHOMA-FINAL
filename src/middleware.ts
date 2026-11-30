import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from './db';

interface TokenPayload {
  sub: number;
  email: string;
  perfil: string;
}

declare global {
  namespace Express {
    interface Request {
      usuario?: TokenPayload;
    }
  }
}

export function autenticar(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ erro: 'Token não fornecido' });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const secreto = process.env.JWT_SECRET;

    if (!secreto) {
      res.status(500).json({ erro: 'JWT_SECRET não configurado' });
      return;
    }

    const payload = jwt.verify(token, secreto) as unknown as TokenPayload;
    req.usuario = payload;
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido ou expirado' });
    return;
  }
}

export async function exigirPerfilFazendeiro(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.usuario) {
    res.status(401).json({ erro: 'Não autenticado' });
    return;
  }

  if (req.usuario.perfil !== 'fazendeiro') {
    res.status(403).json({ erro: 'Acesso restrito a fazendeiros' });
    return;
  }

  next();
}

export async function verificarFazendaDoUsuario(
  usuarioId: number
): Promise<number | null> {
  const resultado = await pool.query(
    'SELECT fazenda_id FROM funcionarios WHERE usuario_id = $1',
    [usuarioId]
  );

  if (resultado.rows.length === 0) {
    return null;
  }

  return resultado.rows[0].fazenda_id;
}
