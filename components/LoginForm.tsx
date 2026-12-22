'use client';

import { useActionState, useState } from 'react';
import { loginAction } from '@/app/actions';
import SubmitButton from './SubmitButton';

export default function LoginForm() {
  const [state, formAction] = useActionState(loginAction, null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  return (
    <form action={formAction} className="stack">
      <label>
        Username
        <input
          type="text"
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      {state?.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <SubmitButton className="btn btn-primary" pendingText="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
