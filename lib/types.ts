export type RoundStatus = 'open' | 'closed';

export interface Voter {
  id: number;
  name: string;
  connected: boolean;
}

export interface Round {
  id: number;
  number: number;
  status: RoundStatus;
  createdAt: string;
  closedAt: string | null;
}

export interface CandidateResult {
  voterId: number;
  name: string;
  votes: number;
}

export interface BallotRow {
  voterId: number;
  voterName: string;
  candidateId: number;
  candidateName: string;
  updatedAt: string;
}

export interface RoundView {
  round: Round;
  candidates: CandidateResult[];
  totalVotes: number;
  totalVoters: number;
  voters: Voter[];
  votedVoterIds: number[];
  notVoted: Voter[];
  ballots: BallotRow[];
}

export interface ActionState {
  error?: string;
  ok?: boolean;
  message?: string;
}
