import type { CandidateResult } from '@/lib/types';

export default function ResultTable({
  candidates,
  totalVotes,
}: {
  candidates: CandidateResult[];
  totalVotes: number;
}) {
  if (candidates.length === 0) return <p className="muted">No candidates.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Candidate</th>
          <th className="num">Votes</th>
          <th className="num">Share</th>
        </tr>
      </thead>
      <tbody>
        {candidates.map((c, i) => {
          const pct = totalVotes > 0 ? Math.round((c.votes / totalVotes) * 100) : 0;
          return (
            <tr key={c.voterId}>
              <td>{i + 1}</td>
              <td>{c.name}</td>
              <td className="num">{c.votes}</td>
              <td className="num">{pct}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
