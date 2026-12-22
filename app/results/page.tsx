import AutoRefresh from '@/components/AutoRefresh';
import ResultTable from '@/components/ResultTable';
import { getResultsData } from '@/lib/election';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  const data = await getResultsData();
  const latest = data.rounds[data.rounds.length - 1] ?? null;
  return (
    <>
      <AutoRefresh intervalMs={10000} />
      <h1>Results</h1>
      {data.finished ? (
        <div className="banner banner-success">The election is complete.</div>
      ) : null}
      {data.rounds.length === 0 ? (
        <div className="card">
          <p className="muted">No results yet. Results appear here after each round closes.</p>
        </div>
      ) : (
        data.rounds
          .slice()
          .reverse()
          .map((view) => (
            <div className="card" key={view.round.id}>
              <h2>
                Round {view.round.number}
                {data.finished && latest && view.round.id === latest.round.id
                  ? ' — Final result'
                  : ''}
              </h2>
              <p className="muted">
                {view.totalVotes} {view.totalVotes === 1 ? 'vote' : 'votes'} cast ·{' '}
                {view.totalVoters} {view.totalVoters === 1 ? 'voter' : 'voters'}
              </p>
              <ResultTable candidates={view.candidates} totalVotes={view.totalVotes} />
            </div>
          ))
      )}
    </>
  );
}
