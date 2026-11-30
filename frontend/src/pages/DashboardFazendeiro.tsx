import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { Funcionario, Tarefa, Notificacao } from '../types';

export default function DashboardFazendeiro() {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    Promise.all([
      api.get<Funcionario[]>('/funcionarios'),
      api.get<Tarefa[]>('/tarefas'),
      api.get<Notificacao[]>('/notificacoes'),
    ])
      .then(([f, t, n]) => {
        setFuncionarios(f);
        setTarefas(t);
        setNotificacoes(n);
      })
      .catch((err: unknown) => setErro(err instanceof Error ? err.message : 'Erro ao carregar dados'))
      .finally(() => setCarregando(false));
  }, []);

  if (carregando) {
    return (
      <div className="page">
        <div className="card">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="dashboard-header">
        <div>
          <h1>Dashboard do Fazendeiro</h1>
          <p>Gestão de funcionários, tarefas e notificações da fazenda</p>
        </div>
        <nav>
          <Link to="/nova-tarefa" className="btn">
            Nova Tarefa
          </Link>
          <Link to="/cadastro-funcionario" className="btn secondary">
            Cadastrar Funcionário
          </Link>
        </nav>
      </header>

      {erro && <div className="error">{erro}</div>}

      <section className="grid">
        <div className="card">
          <h2>Funcionários ({funcionarios.length})</h2>
          {funcionarios.length === 0 ? (
            <p className="empty">Nenhum funcionário cadastrado.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Cargo</th>
                  <th>Telefone</th>
                  <th>Criado em</th>
                </tr>
              </thead>
              <tbody>
                {funcionarios.map((f) => (
                  <tr key={f.id}>
                    <td>{f.nome}</td>
                    <td>{f.email}</td>
                    <td>{f.cargo || '—'}</td>
                    <td>{f.telefone || '—'}</td>
                    <td>{new Date(f.criado_em).toLocaleDateString('pt-BR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2>Tarefas ({tarefas.length})</h2>
          {tarefas.length === 0 ? (
            <p className="empty">Nenhuma tarefa encontrada.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Responsável</th>
                  <th>Prazo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tarefas.map((t) => (
                  <tr key={t.id}>
                    <td>{t.titulo}</td>
                    <td>{t.responsavel_nome}</td>
                    <td>{t.prazo}</td>
                    <td>
                      <span className={`badge ${t.status}`}>{t.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Notificações ({notificacoes.length})</h2>
        {notificacoes.length === 0 ? (
          <p className="empty">Sem notificações.</p>
        ) : (
          <ul>
            {notificacoes.map((n) => (
              <li key={n.id} className={!n.lida ? 'notificacao-nao-lida' : ''}>
                <strong>{n.tarefa_titulo ? `Tarefa "${n.tarefa_titulo}"` : 'Sistema'}:</strong>
                {n.mensagem}
                <span className="notificacao-data">
                  {new Date(n.criada_em).toLocaleString('pt-BR')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
