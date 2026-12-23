'use client';

import { useActionState } from 'react';
import type { ReactNode } from 'react';
import type { ActionState } from '@/lib/types';

export default function ActionForm({
  action,
  children,
  className,
  successMessage,
  encType,
}: {
  action: (prev: ActionState | null, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  successMessage?: string;
  encType?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className} encType={encType}>
      {children}
      {state?.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok && (state.message || successMessage) ? (
        <p className="form-success" role="status">
          {state.message ?? successMessage}
        </p>
      ) : null}
    </form>
  );
}
