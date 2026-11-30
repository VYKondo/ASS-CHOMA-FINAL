import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { Funcionario } from '../types';

export default function NovaTarefa() {
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [prazo, setPrazo] = useState('');
  const [responsavelId, setResponsavelId] = useState('');
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    api.get<Funcionario[]>('/funcionarios').then(setFuncionarios).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      await api.post('/tarefas', {
        titulo,
        descricao,
        prazo,
        responsavelId: Number(responsavelId),
      });
      setSucesso('Tarefa criada com sucesso!');
      setTitulo('');
      setDescricao('');
      setPrazo('');
      setResponsavelId('');
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar tarefa');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Nova Tarefa</h1>
        {erro && <div className="error">{erro}</div>}
        {sucesso && <div className="success">{sucesso}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="titulo">Título</label>
            <input
              id="titulo"
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="descricao">Descrição</label>
            <textarea
              id="descricao"
              required
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="prazo">Prazo</label>
            <input
              id="prazo"
              type="date"
              required
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="responsavel_id">Responsável</label>
            <select
              id="responsavel_id"
              required
              value={responsavelId}
              onChange={(e) => setResponsavelId(e.target.value)}
            >
              <option value="">Selecione um funcionário</option>
              {funcionarios.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome} ({f.cargo || 'Sem cargo'})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn" disabled={carregando}>
            {carregando ? 'Criando...' : 'Criar Tarefa'}
          </button>
        </form>
        <p>
          <Link to="/dashboard">Voltar ao dashboard</Link>
        </p>
      </div>
    </div>
  );
}
