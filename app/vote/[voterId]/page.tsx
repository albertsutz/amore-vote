import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { logoutVoterAction } from '@/app/actions';
import BallotForm from '@/components/BallotForm';
import SubmitButton from '@/components/SubmitButton';
import { getBallotData } from '@/lib/election';
import { getVoterSession } from '@/lib/voter-session';

export const dynamic = 'force-dynamic';

export default async function VotePage({
  params,
  searchParams,
}: {
  params: Promise<{ voterId: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { voterId: voterIdRaw } = await params;
  const { saved } = await searchParams;
  const voterId = Number(voterIdRaw);
  if (!Number.isInteger(voterId)) notFound();

  const session = await getVoterSession();
  if (!session || session.voterId !== voterId) {
    redirect(`/claim/${voterId}`);
  }

  const data = await getBallotData(voterId);
  if (!data) notFound();
  if (!data.round) redirect('/');

  const { voter, round, candidates, existingCandidateId } = data;
  const existing = existingCandidateId !== null;
  const existingName = existing
    ? candidates.find((c) => c.voterId === existingCandidateId)?.name
    : null;

  return (
    <>
      <p>
        <Link href="/">← Back to voter list</Link>
      </p>
      <div className="voter-bar">
        <div>
          <p className="eyebrow">Voter session</p>
          <h1>
            You are logged in as <strong>{voter.name}</strong>
          </h1>
          <p className="muted">Round {round.number}</p>
        </div>
        <form action={logoutVoterAction} className="inline-form">
          <SubmitButton className="btn btn-small" pendingText="Logging out…">
            Log out
          </SubmitButton>
        </form>
      </div>

      {saved === '1' && existing ? (
        <div className="banner banner-success">
          Your vote{existingName ? ` for ${existingName}` : ''} is recorded. You can change it until
          this round closes.
        </div>
      ) : existing ? (
        <div className="banner banner-info">
          You already voted{existingName ? ` for ${existingName}` : ''}. You can change your vote
          until this round closes.
        </div>
      ) : null}

      <div className="card">
        {candidates.length === 0 ? (
          <p className="muted">There are no candidates in this round.</p>
        ) : (
          <BallotForm
            roundId={round.id}
            voterId={voter.id}
            hadVote={existing}
            candidates={candidates}
            initialCandidateId={existingCandidateId}
          />
        )}
      </div>
    </>
  );
}
