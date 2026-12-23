'use client';

import { addVotersBatchAction } from '@/app/actions';
import ActionForm from './ActionForm';
import SubmitButton from './SubmitButton';

export default function BatchAddVotersForm() {
  return (
    <details className="batch-add">
      <summary>Batch add from a text file</summary>
      <p className="muted">
        Upload a plain text file with one name per line. Blank lines are ignored, duplicates are
        skipped (case-insensitive), and each name can be up to 80 characters.
      </p>
      <ActionForm action={addVotersBatchAction} encType="multipart/form-data">
        <div className="form-row">
          <input
            type="file"
            name="file"
            accept=".txt,text/plain"
            required
            aria-label="Names text file"
          />
          <SubmitButton className="btn" pendingText="Adding…">
            Add names from file
          </SubmitButton>
        </div>
      </ActionForm>
    </details>
  );
}
