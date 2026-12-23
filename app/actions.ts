'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { checkCredentials, clearAdminCookie, isAdmin, setAdminCookie } from '@/lib/auth';
import {
  addVoter,
  addVotersBatch,
  castVote,
  closeRound,
  disconnectVoter,
  finishElection,
  normalizeName,
  releaseVoterSession,
  reopenElection,
  reopenRound,
  removeVoter,
  resetElection,
  resetElectionKeepVoters,
  startFirstRound,
  startNextRound,
} from '@/lib/election';
import { clearVoterSessionCookie, getVoterSession } from '@/lib/voter-session';
import type { ActionState } from '@/lib/types';

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/results');
  revalidatePath('/admin');
}

export async function loginAction(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!checkCredentials(username, password)) {
    return { error: 'Invalid username or password.' };
  }
  await setAdminCookie();
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  await clearAdminCookie();
  redirect('/admin');
}

export async function logoutVoterAction(): Promise<void> {
  const session = await getVoterSession();
  if (session) {
    await releaseVoterSession(session.voterId, session.token);
  }
  await clearVoterSessionCookie();
  revalidateAll();
  redirect('/');
}

export async function addVoterAction(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: 'Please log in again.' };
  const name = normalizeName(String(formData.get('name') ?? ''));
  if (!name) return { error: 'Enter a name.' };
  if (name.length > 80) return { error: 'Name is too long (max 80 characters).' };
  const added = await addVoter(name);
  if (!added) return { error: `“${name}” is already on the list.` };
  revalidateAll();
  return { ok: true };
}

export async function addVotersBatchAction(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: 'Please log in again.' };
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose a text file with one name per line.' };
  }
  if (file.size > 1_000_000) return { error: 'File is too large (max 1 MB).' };
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { error: 'Could not read the file.' };
  }
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const names: string[] = [];
  const invalidLines: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const name = normalizeName(lines[i]);
    if (!name) continue;
    if (name.length > 80) {
      invalidLines.push(i + 1);
      continue;
    }
    names.push(name);
  }
  if (names.length === 0) {
    return {
      error:
        invalidLines.length > 0
          ? `No valid names found (line${invalidLines.length === 1 ? '' : 's'} ${invalidLines.slice(0, 5).join(', ')} too long).`
          : 'No names found in the file.',
    };
  }
  if (names.length > 500) return { error: 'Too many names in one file (max 500).' };
  const { added, skipped } = await addVotersBatch(names);
  revalidateAll();
  const parts = [`Added ${added} ${added === 1 ? 'name' : 'names'}.`];
  if (skipped > 0) {
    parts.push(`Skipped ${skipped} duplicate ${skipped === 1 ? 'name' : 'names'}.`);
  }
  if (invalidLines.length > 0) {
    const shown = invalidLines.slice(0, 5).join(', ');
    parts.push(
      `Skipped ${invalidLines.length} too-long ${invalidLines.length === 1 ? 'line' : 'lines'} (line${invalidLines.length === 1 ? '' : 's'} ${shown}${invalidLines.length > 5 ? ', …' : ''}).`
    );
  }
  return { ok: true, message: parts.join(' ') };
}

export async function removeVoterAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) return;
  const voterId = Number(formData.get('voterId'));
  if (!Number.isInteger(voterId)) return;
  await removeVoter(voterId);
  revalidateAll();
}

export async function disconnectVoterAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) return;
  const voterId = Number(formData.get('voterId'));
  if (!Number.isInteger(voterId)) return;
  await disconnectVoter(voterId);
  revalidateAll();
}

export async function startFirstRoundAction(
  _prev: ActionState | null,
  _formData: FormData
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: 'Please log in again.' };
  try {
    await startFirstRound();
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not start the round.' };
  }
  revalidateAll();
  return { ok: true };
}

export async function closeRoundAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) return;
  const roundId = Number(formData.get('roundId'));
  if (!Number.isInteger(roundId)) return;
  await closeRound(roundId);
  revalidateAll();
}

export async function reopenRoundAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) return;
  const roundId = Number(formData.get('roundId'));
  if (!Number.isInteger(roundId)) return;
  await reopenRound(roundId);
  revalidateAll();
}

export async function startNextRoundAction(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: 'Please log in again.' };
  const ids = formData
    .getAll('candidateIds')
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n));
  if (ids.length === 0) return { error: 'Select at least one candidate to advance.' };
  try {
    await startNextRound(ids);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not start the next round.' };
  }
  revalidateAll();
  return { ok: true };
}

export async function finishElectionAction(): Promise<void> {
  if (!(await isAdmin())) return;
  await finishElection();
  revalidateAll();
}

export async function reopenElectionAction(): Promise<void> {
  if (!(await isAdmin())) return;
  await reopenElection();
  revalidateAll();
}

export async function resetElectionAction(): Promise<void> {
  if (!(await isAdmin())) return;
  await resetElection();
  revalidateAll();
}

export async function resetElectionKeepVotersAction(): Promise<void> {
  if (!(await isAdmin())) return;
  await resetElectionKeepVoters();
  revalidateAll();
}

export async function castVoteAction(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const roundId = Number(formData.get('roundId'));
  const voterId = Number(formData.get('voterId'));
  const candidateId = Number(formData.get('candidateId'));
  const hadVote = formData.get('hadVote') === '1';
  if (!Number.isInteger(roundId) || !Number.isInteger(voterId) || !Number.isInteger(candidateId)) {
    return { error: 'Please choose a candidate.' };
  }
  const session = await getVoterSession();
  if (!session || session.voterId !== voterId) {
    return {
      error: 'Your session has ended. Go back to the voter list and choose your name again.',
    };
  }
  try {
    const result = await castVote({
      roundId,
      voterId,
      candidateId,
      hadVote,
      sessionToken: session.token,
    });
    if (!result.ok) return { error: result.error };
  } catch (err) {
    console.error('castVote failed', err);
    return { error: 'Could not record your vote. Please try again.' };
  }
  revalidateAll();
  redirect(`/vote/${voterId}?saved=1`);
}
