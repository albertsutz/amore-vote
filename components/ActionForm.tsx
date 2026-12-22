'use client';

import { useActionState } from 'react';
import type { ReactNode } from 'react';
import type { ActionState } from '@/lib/types';

export default function ActionForm({
  action,
  children,
  className,
  successMessage,
}: {
  action: (prev: ActionState | null, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  successMessage?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok && successMessage ? (
        <p className="form-success" role="status">
          {successMessage}
        </p>
      ) : null}
    </form>
  );
}
