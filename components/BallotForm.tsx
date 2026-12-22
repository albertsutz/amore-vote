'use client';

import { useActionState, useState } from 'react';
import { castVoteAction } from '@/app/actions';
import SubmitButton from './SubmitButton';

export default function BallotForm({
  roundId,
  voterId,
  hadVote,
  candidates,
  initialCandidateId,
}: {
  roundId: number;
  voterId: number;
  hadVote: boolean;
  candidates: { voterId: number; name: string }[];
  initialCandidateId: number | null;
}) {
  const [state, formAction] = useActionState(castVoteAction, null);
  const [selected, setSelected] = useState<number | null>(initialCandidateId);
  return (
    <form action={formAction} className="stack">
      <input type="hidden" name="roundId" value={roundId} />
      <input type="hidden" name="voterId" value={voterId} />
      <input type="hidden" name="hadVote" value={hadVote ? '1' : '0'} />
      <fieldset className="candidate-list">
        <legend>Choose one candidate</legend>
        {candidates.map((c) => (
          <label key={c.voterId} className="candidate-option">
            <input
              type="radio"
              name="candidateId"
              value={c.voterId}
              checked={selected === c.voterId}
              onChange={() => setSelected(c.voterId)}
              required
            />
            <span>{c.name}</span>
          </label>
        ))}
      </fieldset>
      {state?.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <SubmitButton className="btn btn-primary btn-block" pendingText="Recording…">
        {hadVote ? 'Update vote' : 'Cast vote'}
      </SubmitButton>
    </form>
  );
}
