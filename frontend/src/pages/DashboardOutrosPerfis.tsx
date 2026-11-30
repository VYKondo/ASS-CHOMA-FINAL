import { Link } from 'react-router-dom';

export default function DashboardOutrosPerfis() {
  return (
    <div className="page">
      <div className="card">
        <h1>Dashboard em Construção</h1>
        <p>Esta tela está sendo desenvolvida para o seu perfil.</p>
        <p>
          <Link to="/dashboard">Voltar</Link>
        </p>
      </div>
    </div>
  );
}
