import Link from 'next/link';
import AutoRefresh from '@/components/AutoRefresh';
import ResultTable from '@/components/ResultTable';
import { getPublicHomeData } from '@/lib/election';
import { getVoterSession } from '@/lib/voter-session';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ taken?: string; already?: string; missing?: string }>;
}) {
  const [{ taken, already, missing }, session] = await Promise.all([
    searchParams,
    getVoterSession(),
  ]);
  const data = await getPublicHomeData();

  const notices = (
    <>
      {taken ? (
        <div className="banner banner-warning">
          That name is already in use on another device. Ask the admin to disconnect it if needed.
        </div>
      ) : null}
      {already && session ? (
        <div className="banner banner-info">
          You are already voting as {session.name}. Open your ballot below.
        </div>
      ) : null}
      {missing ? (
        <div className="banner banner-warning">That name is no longer on the list.</div>
      ) : null}
    </>
  );

  if (!data.latestRound) {
    return (
      <>
        <AutoRefresh intervalMs={5000} />
        <h1>Amore Dio Coordinator Vote</h1>
        <div className="card">
          <p className="muted">Voting has not started yet. Please wait for the administrator.</p>
        </div>
      </>
    );
  }

  if (data.open) {
    const { round, voters, totalVoters, totalVotes } = data.open;
    const myVoter = session ? voters.find((v) => v.id === session.voterId) : null;

    if (session && myVoter) {
      return (
        <>
          <AutoRefresh intervalMs={5000} />
          <h1>Round {round.number} — Cast your vote</h1>
          <p className="muted">
            {totalVotes} of {totalVoters} {totalVoters === 1 ? 'voter has' : 'voters have'} voted.
          </p>
          {notices}
          <div className="card session-card">
            <p className="eyebrow">Active session</p>
            <h2>You are voting as {session.name}</h2>
            <p className="muted">
              {myVoter.voted
                ? 'Your vote is recorded. You can change it until this round closes.'
                : 'You have not voted yet.'}{' '}
              This browser stays locked to this name until the admin disconnects it.
            </p>
            <Link href={`/vote/${session.voterId}`} className="btn btn-primary">
              Open my ballot
            </Link>
          </div>
        </>
      );
    }

    return (
      <>
        <AutoRefresh intervalMs={5000} />
        <h1>Round {round.number} — Cast your vote</h1>
        <p className="muted">
          {totalVotes} of {totalVoters} {totalVoters === 1 ? 'voter has' : 'voters have'} voted.
        </p>
        {notices}
        <div className="card">
          <h2>Select your name</h2>
          <p className="muted">
            Choose your name to open your ballot. Once chosen, this browser is locked to that name
            until the admin disconnects it. You can change your vote until the round closes.
          </p>
          <ul className="voter-grid">
            {voters.map((v) => (
              <li key={v.id}>
                {v.connected ? (
                  <span className="voter-locked">
                    {v.name}
                    <span className="in-use">In use</span>
                  </span>
                ) : (
                  <a href={`/claim/${v.id}`}>
                    {v.name}
                    <span className={v.voted ? 'voted' : 'not-voted'}>
                      {v.voted ? 'Voted — click to change' : 'Available'}
                    </span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </>
    );
  }

  const view = data.latestClosed!;
  return (
    <>
      <AutoRefresh intervalMs={5000} />
      <h1>{data.finished ? 'Election complete' : `Round ${view.round.number} closed`}</h1>
      {data.finished ? (
        <div className="banner banner-success">
          The election is complete. Final results are below.
        </div>
      ) : (
        <div className="banner banner-info">Waiting for the next round to start.</div>
      )}
      <div className="card">
        <h2>Round {view.round.number} results</h2>
        <ResultTable candidates={view.candidates} totalVotes={view.totalVotes} />
      </div>
      <p>
        <Link href="/results">See all round results</Link>
      </p>
    </>
  );
}
