import Link from 'next/link';
import AutoRefresh from '@/components/AutoRefresh';
import ResultTable from '@/components/ResultTable';
import { getPublicHomeData } from '@/lib/election';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await getPublicHomeData();

  if (!data.latestRound) {
    return (
      <>
        <AutoRefresh intervalMs={5000} />
        <h1>Amore Dio Coordinator Vote</h1>
        <div className="card">
          <p>Voting has not started yet. Please wait for the administrator.</p>
        </div>
      </>
    );
  }

  if (data.open) {
    const { round, voters, totalVoters, totalVotes } = data.open;
    return (
      <>
        <AutoRefresh intervalMs={5000} />
        <h1>Round {round.number} — Cast your vote</h1>
        <p className="muted">
          {totalVotes} of {totalVoters} {totalVoters === 1 ? 'voter has' : 'voters have'} voted.
        </p>
        <div className="card">
          <h2>Select your name</h2>
          <p className="muted">
            Choose your name to open your ballot. You can change your vote until the round closes.
          </p>
          <ul className="voter-grid">
            {voters.map((v) => (
              <li key={v.id}>
                <Link href={`/vote/${v.id}`}>
                  {v.name}
                  <span className={v.voted ? 'voted' : 'not-voted'}>
                    {v.voted ? 'Voted — click to change' : 'Not voted'}
                  </span>
                </Link>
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
