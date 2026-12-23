import ActionForm from '@/components/ActionForm';
import AddVoterForm from '@/components/AddVoterForm';
import AutoRefresh from '@/components/AutoRefresh';
import BatchAddVotersForm from '@/components/BatchAddVotersForm';
import LoginForm from '@/components/LoginForm';
import NextRoundForm from '@/components/NextRoundForm';
import ResultTable from '@/components/ResultTable';
import SubmitButton from '@/components/SubmitButton';
import {
  closeRoundAction,
  disconnectVoterAction,
  finishElectionAction,
  logoutAction,
  reopenElectionAction,
  reopenRoundAction,
  removeVoterAction,
  resetElectionAction,
  resetElectionKeepVotersAction,
  startFirstRoundAction,
} from '@/app/actions';
import { isAdmin } from '@/lib/auth';
import { getAdminData } from '@/lib/election';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const loggedIn = await isAdmin();
  if (!loggedIn) {
    return (
      <>
        <h1>Admin login</h1>
        <div className="card login-card">
          <LoginForm />
        </div>
      </>
    );
  }

  const data = await getAdminData();
  const { finished, latest, latestView, voters, previousViews } = data;
  const votedSet = new Set(latestView?.votedVoterIds ?? []);
  const connectedCount = voters.filter((v) => v.connected).length;

  return (
    <>
      {latest?.status === 'open' ? <AutoRefresh intervalMs={3000} /> : null}
      <div className="admin-header">
        <h1>Admin</h1>
        <form action={logoutAction} className="inline-form">
          <SubmitButton className="btn btn-small">Log out</SubmitButton>
        </form>
      </div>

      {!process.env.ADMIN_PASSWORD ? (
        <div className="banner banner-warning">
          ADMIN_PASSWORD is not set — using the default admin/admin login. Set ADMIN_PASSWORD in your
          environment.
        </div>
      ) : null}

      {finished ? (
        <div className="banner banner-success row">
          <span>Election is finished.</span>
          <form action={reopenElectionAction} className="inline-form">
            <SubmitButton className="btn btn-small">Reopen election</SubmitButton>
          </form>
        </div>
      ) : null}

      <div className="card">
        <h2>Current round</h2>
        {!latest ? (
          <>
            <p className="muted">
              No round has been started. Add all voters/candidates below, then start round 1.
            </p>
            <ActionForm action={startFirstRoundAction}>
              <SubmitButton className="btn btn-primary" pendingText="Starting…">
                Start round 1
              </SubmitButton>
            </ActionForm>
            {voters.length === 0 ? <p className="muted">Add at least one name first.</p> : null}
          </>
        ) : latest.status === 'open' && latestView ? (
          <>
            <h3>Round {latest.number} — voting open</h3>
            <p className="muted">
              {latestView.totalVotes} of {latestView.totalVoters}{' '}
              {latestView.totalVoters === 1 ? 'voter has' : 'voters have'} voted.
            </p>
            {latestView.notVoted.length > 0 ? (
              <>
                <p className="muted">Not voted yet:</p>
                <ul className="wrap-list">
                  {latestView.notVoted.map((v) => (
                    <li key={v.id}>{v.name}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">Everyone has voted.</p>
            )}
            <h3>Live tally</h3>
            <ResultTable candidates={latestView.candidates} totalVotes={latestView.totalVotes} />
            <div className="row">
              <form action={closeRoundAction} className="inline-form">
                <input type="hidden" name="roundId" value={latest.id} />
                <SubmitButton
                  className="btn btn-primary"
                  pendingText="Closing…"
                  confirm={`Close round ${latest.number}? Voters will no longer be able to change their votes.`}
                >
                  Close round {latest.number}
                </SubmitButton>
              </form>
            </div>
            <details>
              <summary>Individual ballots ({latestView.ballots.length})</summary>
              {latestView.ballots.length === 0 ? (
                <p className="muted">No ballots yet.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Voter</th>
                      <th>Voted for</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestView.ballots.map((b) => (
                      <tr key={b.voterId}>
                        <td>{b.voterName}</td>
                        <td>{b.candidateName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </details>
          </>
        ) : latest.status === 'closed' && latestView ? (
          <>
            <h3>Round {latest.number} — closed</h3>
            <p className="muted">
              {latestView.totalVotes} {latestView.totalVotes === 1 ? 'vote' : 'votes'} cast by{' '}
              {latestView.totalVoters} {latestView.totalVoters === 1 ? 'voter' : 'voters'}.
            </p>
            <ResultTable candidates={latestView.candidates} totalVotes={latestView.totalVotes} />
            {!finished ? (
              <>
                <h3>Select candidates to advance to round {latest.number + 1}</h3>
                <p className="muted">
                  All registered voters will vote again in the next round. Pick who stays in the
                  running.
                </p>
                <NextRoundForm nextNumber={latest.number + 1} candidates={latestView.candidates} />
                <div className="row spaced">
                  <form action={finishElectionAction} className="inline-form">
                    <SubmitButton
                      className="btn"
                      pendingText="Finishing…"
                      confirm="Finish the election? Final results will be shown publicly."
                    >
                      Finish election
                    </SubmitButton>
                  </form>
                </div>
              </>
            ) : null}
            <div className="row spaced">
              <form action={reopenRoundAction} className="inline-form">
                <input type="hidden" name="roundId" value={latest.id} />
                <SubmitButton
                  className="btn btn-small"
                  pendingText="Reopening…"
                  confirm={`Reopen round ${latest.number}? Voters will be able to vote or change votes again.`}
                >
                  Reopen round {latest.number}
                </SubmitButton>
              </form>
            </div>
            <details>
              <summary>Individual ballots ({latestView.ballots.length})</summary>
              {latestView.ballots.length === 0 ? (
                <p className="muted">No ballots.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Voter</th>
                      <th>Voted for</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestView.ballots.map((b) => (
                      <tr key={b.voterId}>
                        <td>{b.voterName}</td>
                        <td>{b.candidateName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </details>
          </>
        ) : null}
      </div>

      <div className="card">
        <h2>
          Voters &amp; candidates ({voters.length})
          {connectedCount > 0 ? (
            <span className="heading-note"> · {connectedCount} connected</span>
          ) : null}
        </h2>
        <p className="muted">
          Names are used both as the voter list and as the candidate pool. Removing a name also removes
          their votes. Connected voters are locked to their browser until you disconnect them.
        </p>
        <AddVoterForm />
        <BatchAddVotersForm />
        <p className="muted">
          <a href="/admin/export" className="btn btn-small">
            Export names (.txt)
          </a>
        </p>
        {voters.length === 0 ? (
          <p className="muted">No names yet.</p>
        ) : (
          <ul className="list-plain">
            {voters.map((v) => {
              const voted = latestView ? votedSet.has(v.id) : false;
              return (
                <li key={v.id}>
                  <span>
                    {v.name}{' '}
                    {v.connected ? <span className="pill pill-connected">Connected</span> : null}
                    {latestView ? (
                      <span className={voted ? 'pill pill-voted' : 'pill pill-not-voted'}>
                        {voted ? 'Voted' : 'Not voted'}
                      </span>
                    ) : null}
                  </span>
                  <span className="row">
                    {v.connected ? (
                      <form action={disconnectVoterAction} className="inline-form">
                        <input type="hidden" name="voterId" value={v.id} />
                        <SubmitButton
                          className="btn btn-small"
                          pendingText="Disconnecting…"
                          confirm={`Disconnect ${v.name}? They will need to choose their name again.`}
                        >
                          Disconnect
                        </SubmitButton>
                      </form>
                    ) : null}
                    <form action={removeVoterAction} className="inline-form">
                      <input type="hidden" name="voterId" value={v.id} />
                      <SubmitButton
                        className="btn btn-small btn-danger"
                        pendingText="Removing…"
                        confirm={`Remove ${v.name}? This also removes their votes.`}
                      >
                        Remove
                      </SubmitButton>
                    </form>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {previousViews.length > 0 ? (
        <div className="card">
          <h2>Previous rounds</h2>
          {previousViews
            .slice()
            .reverse()
            .map((view) => (
              <details key={view.round.id}>
                <summary>
                  Round {view.round.number} — {view.totalVotes}{' '}
                  {view.totalVotes === 1 ? 'vote' : 'votes'}
                </summary>
                <ResultTable candidates={view.candidates} totalVotes={view.totalVotes} />
                {view.ballots.length > 0 ? (
                  <details>
                    <summary>Individual ballots ({view.ballots.length})</summary>
                    <table>
                      <thead>
                        <tr>
                          <th>Voter</th>
                          <th>Voted for</th>
                        </tr>
                      </thead>
                      <tbody>
                        {view.ballots.map((b) => (
                          <tr key={b.voterId}>
                            <td>{b.voterName}</td>
                            <td>{b.candidateName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                ) : null}
              </details>
            ))}
        </div>
      ) : null}

      <div className="card danger-zone">
        <h2>Reset election</h2>
        <p className="muted">
          Clear all rounds, ballots, results, and active sessions, but keep the voter/candidate
          list. This cannot be undone.
        </p>
        <form action={resetElectionKeepVotersAction} className="inline-form">
          <SubmitButton
            className="btn btn-danger"
            pendingText="Resetting…"
            confirm="Reset the election? All rounds, ballots, results, and active sessions will be cleared. The voter/candidate list will be kept."
          >
            Reset election
          </SubmitButton>
        </form>
      </div>

      <div className="card danger-zone">
        <h2>Reset everything</h2>
        <p className="muted">
          Remove all voters, rounds, ballots, and results, and start over from an empty election.
          This cannot be undone.
        </p>
        <form action={resetElectionAction} className="inline-form">
          <SubmitButton
            className="btn btn-danger"
            pendingText="Resetting…"
            confirm="Reset everything? All voters, rounds, ballots, and results will be permanently deleted."
          >
            Reset everything
          </SubmitButton>
        </form>
      </div>
    </>
  );
}
