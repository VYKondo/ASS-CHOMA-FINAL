import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function Cadastro() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [perfil, setPerfil] = useState('fazendeiro');
  const [nomeFazenda, setNomeFazenda] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      const body: {
        nome: string;
        email: string;
        senha: string;
        perfil: string;
        nome_fazenda?: string;
      } = { nome, email, senha, perfil };
      if (perfil === 'fazendeiro' && nomeFazenda) {
        body.nome_fazenda = nomeFazenda;
      }
      await api.post('/auth/cadastro', body);
      setSucesso('Cadastro realizado com sucesso. Faça login.');
      setNome('');
      setEmail('');
      setSenha('');
      setNomeFazenda('');
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao cadastrar');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Cadastro</h1>
        {erro && <div className="error">{erro}</div>}
        {sucesso && <div className="success">{sucesso}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="nome">Nome</label>
            <input
              id="nome"
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="senha">Senha (mín. 8 caracteres)</label>
            <input
              id="senha"
              type="password"
              required
              minLength={8}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="perfil">Perfil</label>
            <select
              id="perfil"
              value={perfil}
              onChange={(e) => setPerfil(e.target.value)}
            >
              <option value="fazendeiro">Fazendeiro</option>
              <option value="funcionario">Funcionário</option>
              <option value="administrador">Administrador</option>
              <option value="gerente_financeiro">Gerente Financeiro</option>
              <option value="estoquista">Estoquista</option>
            </select>
          </div>
          {perfil === 'fazendeiro' && (
            <div className="form-group">
              <label htmlFor="nome_fazenda">Nome da Fazenda</label>
              <input
                id="nome_fazenda"
                type="text"
                value={nomeFazenda}
                onChange={(e) => setNomeFazenda(e.target.value)}
              />
            </div>
          )}
          <button type="submit" className="btn" disabled={carregando}>
            {carregando ? 'Cadastrando...' : 'Cadastrar'}
          </button>
        </form>
        <p>Já tem conta? <Link to="/login">Faça login</Link></p>
      </div>
    </div>
  );
}
