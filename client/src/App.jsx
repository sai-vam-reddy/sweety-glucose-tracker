import React, { useEffect, useState } from 'react';
import { loadSession, saveSession, setUnauthorizedHandler } from './api.js';
import AuthForm from './components/AuthForm.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const [session, setSession] = useState(loadSession);

  const update = (s) => { saveSession(s); setSession(s); };
  useEffect(() => setUnauthorizedHandler(() => update(null)), []);

  return (
    <>
      <header className="topbar">
        <h1>🩸 Sweety</h1>
        {session && (
          <div className="who">
            <span>{session.user.name}</span>
            <button onClick={() => update(null)}>Log out</button>
          </div>
        )}
      </header>
      <main>{session ? <Dashboard /> : <AuthForm onLogin={update} />}</main>
    </>
  );
}
