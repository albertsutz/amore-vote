'use client';

import { useActionState, useRef } from 'react';
import { startNextRoundAction } from '@/app/actions';
import type { CandidateResult } from '@/lib/types';
import SubmitButton from './SubmitButton';

export default function NextRoundForm({
  nextNumber,
  candidates,
}: {
  nextNumber: number;
  candidates: CandidateResult[];
}) {
  const [state, formAction] = useActionState(startNextRoundAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  function selectTop(n: number) {
    const form = formRef.current;
    if (!form) return;
    form.querySelectorAll<HTMLInputElement>('input[name="candidateIds"]').forEach((box) => {
      box.checked = Number(box.dataset.rank) <= n;
    });
  }

  function clearAll() {
    const form = formRef.current;
    if (!form) return;
    form.querySelectorAll<HTMLInputElement>('input[name="candidateIds"]').forEach((box) => {
      box.checked = false;
    });
  }

  return (
    <form ref={formRef} action={formAction}>
      <div className="quick-select">
        <button type="button" className="btn btn-small" onClick={() => selectTop(3)}>
          Select top 3
        </button>
        <button type="button" className="btn btn-small" onClick={() => selectTop(10)}>
          Select top 10
        </button>
        <button type="button" className="btn btn-small" onClick={clearAll}>
          Clear
        </button>
      </div>
      <ul className="candidate-pick-list">
        {candidates.map((c, index) => (
          <li key={c.voterId}>
            <label>
              <input
                type="checkbox"
                name="candidateIds"
                value={c.voterId}
                data-rank={index + 1}
              />
              <span className="pick-name">{c.name}</span>
              <span className="pick-votes">
                {c.votes} {c.votes === 1 ? 'vote' : 'votes'}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {state?.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <SubmitButton className="btn btn-primary" pendingText="Starting…">
        Start round {nextNumber} with selected
      </SubmitButton>
    </form>
  );
}
