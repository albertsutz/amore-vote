import type { PoolClient } from 'pg';
import { ensureSchema, getPool, query } from './db';
import type { BallotRow, CandidateResult, Round, RoundView, Voter } from './types';

interface RoundRow {
  id: number;
  number: number;
  status: 'open' | 'closed';
  created_at: Date;
  closed_at: Date | null;
}

function mapRound(row: RoundRow): Round {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    closedAt: row.closed_at ? row.closed_at.toISOString() : null,
  };
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export async function getVoters(): Promise<Voter[]> {
  return query<Voter>(
    'SELECT id, name, (session_token IS NOT NULL) AS connected FROM voters ORDER BY lower(name), id'
  );
}

export async function getRounds(): Promise<Round[]> {
  const rows = await query<RoundRow>(
    'SELECT id, number, status, created_at, closed_at FROM rounds ORDER BY number ASC'
  );
  return rows.map(mapRound);
}

export async function getLatestRound(): Promise<Round | null> {
  const rows = await query<RoundRow>(
    'SELECT id, number, status, created_at, closed_at FROM rounds ORDER BY number DESC LIMIT 1'
  );
  return rows.length ? mapRound(rows[0]) : null;
}

export async function isElectionFinished(): Promise<boolean> {
  const rows = await query<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'election_finished'"
  );
  return rows[0]?.value === '1';
}

export async function getRoundView(roundId: number): Promise<RoundView> {
  const [roundRows, candidateRows, voters, ballotRows] = await Promise.all([
    query<RoundRow>(
      'SELECT id, number, status, created_at, closed_at FROM rounds WHERE id = $1',
      [roundId]
    ),
    query<{ voter_id: number; name: string; votes: number }>(
      `SELECT v.id AS voter_id, v.name, COUNT(b.voter_id)::int AS votes
       FROM round_candidates rc
       JOIN voters v ON v.id = rc.voter_id
       LEFT JOIN ballots b ON b.round_id = rc.round_id AND b.candidate_id = rc.voter_id
       WHERE rc.round_id = $1
       GROUP BY v.id, v.name
       ORDER BY votes DESC, lower(v.name) ASC, v.id ASC`,
      [roundId]
    ),
    getVoters(),
    query<{
      voter_id: number;
      voter_name: string;
      candidate_id: number;
      candidate_name: string;
      updated_at: Date;
    }>(
      `SELECT b.voter_id, vv.name AS voter_name, b.candidate_id, vc.name AS candidate_name, b.updated_at
       FROM ballots b
       JOIN voters vv ON vv.id = b.voter_id
       JOIN voters vc ON vc.id = b.candidate_id
       WHERE b.round_id = $1
       ORDER BY lower(vv.name), vv.id`,
      [roundId]
    ),
  ]);
  if (!roundRows.length) throw new Error('Round not found.');
  const round = mapRound(roundRows[0]);

  const candidates: CandidateResult[] = candidateRows.map((r) => ({
    voterId: r.voter_id,
    name: r.name,
    votes: r.votes,
  }));
  const ballots: BallotRow[] = ballotRows.map((r) => ({
    voterId: r.voter_id,
    voterName: r.voter_name,
    candidateId: r.candidate_id,
    candidateName: r.candidate_name,
    updatedAt: r.updated_at.toISOString(),
  }));

  const votedSet = new Set(ballots.map((b) => b.voterId));
  const notVoted = voters.filter((v) => !votedSet.has(v.id));

  return {
    round,
    candidates,
    totalVotes: ballots.length,
    totalVoters: voters.length,
    voters,
    votedVoterIds: [...votedSet],
    notVoted,
    ballots,
  };
}

export interface PublicOpenRound {
  round: Round;
  voters: { id: number; name: string; voted: boolean; connected: boolean }[];
  totalVoters: number;
  totalVotes: number;
}

export interface PublicHomeData {
  finished: boolean;
  latestRound: Round | null;
  open: PublicOpenRound | null;
  latestClosed: RoundView | null;
}

export async function getPublicHomeData(): Promise<PublicHomeData> {
  const [finished, latest] = await Promise.all([isElectionFinished(), getLatestRound()]);
  if (!latest) return { finished, latestRound: null, open: null, latestClosed: null };

  const view = await getRoundView(latest.id);
  if (latest.status === 'open') {
    const votedSet = new Set(view.votedVoterIds);
    return {
      finished,
      latestRound: latest,
      open: {
        round: latest,
        voters: view.voters.map((v) => ({
          id: v.id,
          name: v.name,
          voted: votedSet.has(v.id),
          connected: v.connected,
        })),
        totalVoters: view.totalVoters,
        totalVotes: view.totalVotes,
      },
      latestClosed: null,
    };
  }
  return { finished, latestRound: latest, open: null, latestClosed: view };
}

export interface BallotData {
  voter: Voter;
  round: Round | null;
  candidates: { voterId: number; name: string }[];
  existingCandidateId: number | null;
}

export async function getBallotData(voterId: number): Promise<BallotData | null> {
  const [voterRows, latest] = await Promise.all([
    query<{ id: number; name: string; connected: boolean }>(
      'SELECT id, name, (session_token IS NOT NULL) AS connected FROM voters WHERE id = $1',
      [voterId]
    ),
    getLatestRound(),
  ]);
  if (!voterRows.length) return null;
  const voter = voterRows[0];

  if (!latest || latest.status !== 'open') {
    return { voter, round: null, candidates: [], existingCandidateId: null };
  }

  const [candidateRows, ballotRows] = await Promise.all([
    query<{ voter_id: number; name: string }>(
      `SELECT v.id AS voter_id, v.name
       FROM round_candidates rc
       JOIN voters v ON v.id = rc.voter_id
       WHERE rc.round_id = $1
       ORDER BY lower(v.name), v.id`,
      [latest.id]
    ),
    query<{ candidate_id: number }>(
      'SELECT candidate_id FROM ballots WHERE round_id = $1 AND voter_id = $2',
      [latest.id, voterId]
    ),
  ]);

  return {
    voter,
    round: latest,
    candidates: candidateRows.map((r) => ({ voterId: r.voter_id, name: r.name })),
    existingCandidateId: ballotRows[0]?.candidate_id ?? null,
  };
}

export interface ResultsData {
  finished: boolean;
  rounds: RoundView[];
}

export async function getResultsData(): Promise<ResultsData> {
  const [finished, rounds] = await Promise.all([isElectionFinished(), getRounds()]);
  const closed = rounds.filter((r) => r.status === 'closed');
  const views = await Promise.all(closed.map((r) => getRoundView(r.id)));
  return { finished, rounds: views };
}

export interface AdminData {
  finished: boolean;
  rounds: Round[];
  latest: Round | null;
  latestView: RoundView | null;
  voters: Voter[];
  previousViews: RoundView[];
}

export async function getAdminData(): Promise<AdminData> {
  const [finished, rounds, voters] = await Promise.all([
    isElectionFinished(),
    getRounds(),
    getVoters(),
  ]);
  const latest = rounds.length ? rounds[rounds.length - 1] : null;
  const latestView = latest ? await getRoundView(latest.id) : null;
  const previousClosed = rounds.filter((r) => r.status === 'closed' && r.id !== latest?.id);
  const previousViews = await Promise.all(previousClosed.map((r) => getRoundView(r.id)));
  return { finished, rounds, latest, latestView, voters, previousViews };
}

async function setSetting(client: PoolClient, key: string, value: string): Promise<void> {
  await client.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, value]
  );
}

export async function addVotersBatch(
  names: string[]
): Promise<{ added: number; skipped: number }> {
  await ensureSchema();
  if (names.length === 0) return { added: 0, skipped: 0 };
  const nameKeys = names.map((name) => name.toLowerCase());
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query<{ id: number }>(
      `INSERT INTO voters (name, name_key)
       SELECT n, k FROM unnest($1::text[], $2::text[]) AS input(n, k)
       ON CONFLICT (name_key) DO NOTHING
       RETURNING id`,
      [names, nameKeys]
    );
    const addedIds = inserted.rows.map((row) => row.id);
    if (addedIds.length > 0) {
      const openRound = await client.query<{ id: number }>(
        "SELECT id FROM rounds WHERE status = 'open' ORDER BY number DESC LIMIT 1"
      );
      if (openRound.rowCount) {
        await client.query(
          `INSERT INTO round_candidates (round_id, voter_id)
           SELECT $1, unnest($2::int[])
           ON CONFLICT DO NOTHING`,
          [openRound.rows[0].id, addedIds]
        );
      }
    }
    await client.query('COMMIT');
    return { added: addedIds.length, skipped: names.length - addedIds.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function addVoter(name: string): Promise<boolean> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query<{ id: number }>(
      `INSERT INTO voters (name, name_key) VALUES ($1, $2)
       ON CONFLICT (name_key) DO NOTHING RETURNING id`,
      [name, name.toLowerCase()]
    );
    if (!inserted.rowCount) {
      await client.query('ROLLBACK');
      return false;
    }
    const voterId = inserted.rows[0].id;
    const openRound = await client.query<{ id: number }>(
      "SELECT id FROM rounds WHERE status = 'open' ORDER BY number DESC LIMIT 1"
    );
    if (openRound.rowCount) {
      await client.query(
        'INSERT INTO round_candidates (round_id, voter_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [openRound.rows[0].id, voterId]
      );
    }
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function removeVoter(voterId: number): Promise<void> {
  await query('DELETE FROM voters WHERE id = $1', [voterId]);
}

export type ClaimResult = 'claimed' | 'taken' | 'missing';

export async function claimVoter(voterId: number, token: string): Promise<ClaimResult> {
  await ensureSchema();
  const updated = await query<{ id: number }>(
    `UPDATE voters SET session_token = $2, session_started_at = now()
     WHERE id = $1 AND session_token IS NULL RETURNING id`,
    [voterId, token]
  );
  if (updated.length) return 'claimed';
  const exists = await query<{ id: number }>('SELECT id FROM voters WHERE id = $1', [voterId]);
  return exists.length ? 'taken' : 'missing';
}

export async function disconnectVoter(voterId: number): Promise<void> {
  await query(
    'UPDATE voters SET session_token = NULL, session_started_at = NULL WHERE id = $1',
    [voterId]
  );
}

export async function releaseVoterSession(voterId: number, token: string): Promise<void> {
  await query(
    `UPDATE voters SET session_token = NULL, session_started_at = NULL
     WHERE id = $1 AND session_token = $2`,
    [voterId, token]
  );
}

export async function startFirstRound(): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT 1 FROM rounds LIMIT 1');
    if (existing.rowCount) throw new Error('A round has already been started.');
    const voters = await client.query<{ id: number }>('SELECT id FROM voters ORDER BY id');
    if (!voters.rowCount) throw new Error('Add at least one voter before starting.');
    const round = await client.query<{ id: number }>(
      "INSERT INTO rounds (number, status) VALUES (1, 'open') RETURNING id"
    );
    const roundId = round.rows[0].id;
    for (const v of voters.rows) {
      await client.query(
        'INSERT INTO round_candidates (round_id, voter_id) VALUES ($1, $2)',
        [roundId, v.id]
      );
    }
    await setSetting(client, 'election_finished', '0');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closeRound(roundId: number): Promise<void> {
  await query(
    "UPDATE rounds SET status = 'closed', closed_at = now() WHERE id = $1 AND status = 'open'",
    [roundId]
  );
}

export async function reopenRound(roundId: number): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const latest = await client.query<{ id: number; status: string }>(
      'SELECT id, status FROM rounds ORDER BY number DESC LIMIT 1 FOR UPDATE'
    );
    if (!latest.rowCount || latest.rows[0].id !== roundId) {
      throw new Error('Only the latest round can be reopened.');
    }
    if (latest.rows[0].status !== 'closed') {
      throw new Error('This round is already open.');
    }
    await client.query(
      "UPDATE rounds SET status = 'open', closed_at = NULL WHERE id = $1",
      [roundId]
    );
    await setSetting(client, 'election_finished', '0');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function startNextRound(selectedIds: number[]): Promise<void> {
  await ensureSchema();
  const uniqueIds = [...new Set(selectedIds)];
  if (uniqueIds.length === 0) throw new Error('Select at least one candidate.');

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const latest = await client.query<RoundRow>(
      'SELECT id, number, status, created_at, closed_at FROM rounds ORDER BY number DESC LIMIT 1 FOR UPDATE'
    );
    if (!latest.rowCount) throw new Error('No round has been started yet.');
    const latestRound = latest.rows[0];
    if (latestRound.status !== 'closed') {
      throw new Error('Close the current round before starting the next one.');
    }

    const valid = await client.query<{ voter_id: number }>(
      'SELECT voter_id FROM round_candidates WHERE round_id = $1 AND voter_id = ANY($2::int[])',
      [latestRound.id, uniqueIds]
    );
    if (valid.rowCount !== uniqueIds.length) {
      throw new Error('Some selected candidates are not in the last round.');
    }

    const nextRound = await client.query<{ id: number }>(
      "INSERT INTO rounds (number, status) VALUES ($1, 'open') RETURNING id",
      [latestRound.number + 1]
    );
    const roundId = nextRound.rows[0].id;
    for (const voterId of uniqueIds) {
      await client.query(
        'INSERT INTO round_candidates (round_id, voter_id) VALUES ($1, $2)',
        [roundId, voterId]
      );
    }
    await setSetting(client, 'election_finished', '0');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function finishElection(): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const latest = await client.query<{ status: string }>(
      'SELECT status FROM rounds ORDER BY number DESC LIMIT 1 FOR UPDATE'
    );
    if (!latest.rowCount) throw new Error('No round has been started yet.');
    if (latest.rows[0].status !== 'closed') {
      throw new Error('Close the current round before finishing the election.');
    }
    await setSetting(client, 'election_finished', '1');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function reopenElection(): Promise<void> {
  await query(
    `INSERT INTO settings (key, value) VALUES ('election_finished', '0')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
  );
}

export async function resetElection(): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(918273645)');
    await client.query(
      'TRUNCATE ballots, round_candidates, rounds, voters, settings RESTART IDENTITY CASCADE'
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function resetElectionKeepVoters(): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(918273645)');
    await client.query(
      'TRUNCATE ballots, round_candidates, rounds, settings RESTART IDENTITY CASCADE'
    );
    await client.query(
      'UPDATE voters SET session_token = NULL, session_started_at = NULL'
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export type CastVoteResult = { ok: true } | { ok: false; error: string };

export async function castVote(input: {
  roundId: number;
  voterId: number;
  candidateId: number;
  hadVote: boolean;
  sessionToken: string;
}): Promise<CastVoteResult> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const roundRes = await client.query<{ status: string }>(
      'SELECT status FROM rounds WHERE id = $1 FOR SHARE',
      [input.roundId]
    );
    if (!roundRes.rowCount) {
      await client.query('ROLLBACK');
      return { ok: false, error: 'This round no longer exists.' };
    }
    if (roundRes.rows[0].status !== 'open') {
      await client.query('ROLLBACK');
      return { ok: false, error: 'This round is closed. Voting is no longer open.' };
    }
    const voterRes = await client.query<{ session_token: string | null }>(
      'SELECT session_token FROM voters WHERE id = $1 FOR SHARE',
      [input.voterId]
    );
    if (!voterRes.rowCount) {
      await client.query('ROLLBACK');
      return { ok: false, error: 'This name is no longer on the voter list.' };
    }
    if (voterRes.rows[0].session_token !== input.sessionToken) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        error: 'Your session was disconnected. Go back to the voter list and choose your name again.',
      };
    }
    const candidateRes = await client.query(
      'SELECT 1 FROM round_candidates WHERE round_id = $1 AND voter_id = $2',
      [input.roundId, input.candidateId]
    );
    if (!candidateRes.rowCount) {
      await client.query('ROLLBACK');
      return { ok: false, error: 'That candidate is not in this round.' };
    }

    if (input.hadVote) {
      await client.query(
        `INSERT INTO ballots (round_id, voter_id, candidate_id) VALUES ($1, $2, $3)
         ON CONFLICT (round_id, voter_id)
         DO UPDATE SET candidate_id = EXCLUDED.candidate_id, updated_at = now()`,
        [input.roundId, input.voterId, input.candidateId]
      );
    } else {
      const inserted = await client.query(
        `INSERT INTO ballots (round_id, voter_id, candidate_id) VALUES ($1, $2, $3)
         ON CONFLICT (round_id, voter_id) DO NOTHING RETURNING voter_id`,
        [input.roundId, input.voterId, input.candidateId]
      );
      if (!inserted.rowCount) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          error:
            'This name has already voted. Go back, open the name again, and change the vote there.',
        };
      }
    }

    await client.query('COMMIT');
    return { ok: true };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
