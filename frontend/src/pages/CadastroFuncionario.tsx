import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function CadastroFuncionario() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [cargo, setCargo] = useState('');
  const [telefone, setTelefone] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      await api.post('/funcionarios', {
        nome,
        email,
        senha,
        cargo: cargo || undefined,
        telefone: telefone || undefined,
      });
      setSucesso('Funcionário cadastrado com sucesso!');
      setNome('');
      setEmail('');
      setSenha('');
      setCargo('');
      setTelefone('');
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao cadastrar funcionário');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Cadastrar Funcionário</h1>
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
            <label htmlFor="cargo">Cargo</label>
            <input
              id="cargo"
              type="text"
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="telefone">Telefone</label>
            <input
              id="telefone"
              type="tel"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </div>
          <button type="submit" className="btn" disabled={carregando}>
            {carregando ? 'Cadastrando...' : 'Cadastrar Funcionário'}
          </button>
        </form>
        <p>
          <Link to="/dashboard">Voltar ao dashboard</Link>
        </p>
      </div>
    </div>
  );
}
