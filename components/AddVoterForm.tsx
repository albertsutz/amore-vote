'use client';

import { addVoterAction } from '@/app/actions';
import ActionForm from './ActionForm';
import SubmitButton from './SubmitButton';

export default function AddVoterForm() {
  return (
    <ActionForm action={addVoterAction} successMessage="Name added.">
      <div className="form-row">
        <input
          type="text"
          name="name"
          placeholder="Full name"
          maxLength={80}
          required
          aria-label="Voter name"
        />
        <SubmitButton className="btn btn-primary" pendingText="Adding…">
          Add name
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
