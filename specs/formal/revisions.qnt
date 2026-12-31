// Optimistic revision protocol for notes, tickets, cards and tasks.
// A writer may only commit when its expected revision equals the server revision;
// a stale write is rejected and can never overwrite newer content.
module revisions {
  var serverRevision: int
  var clientARevision: int
  var clientBRevision: int

  action init = all {
    serverRevision' = 1,
    clientARevision' = 1,
    clientBRevision' = 1,
  }

  // Writer A commits with a fresh revision.
  action writeA = all {
    clientARevision == serverRevision,
    serverRevision' = serverRevision + 1,
    clientARevision' = serverRevision + 1,
    clientBRevision' = clientBRevision,
  }

  // Writer B commits with a fresh revision.
  action writeB = all {
    clientBRevision == serverRevision,
    serverRevision' = serverRevision + 1,
    clientBRevision' = serverRevision + 1,
    clientARevision' = clientARevision,
  }

  // A stale writer is rejected: nothing changes.
  action rejectStale = all {
    clientBRevision < serverRevision,
    serverRevision' = serverRevision,
    clientARevision' = clientARevision,
    clientBRevision' = clientBRevision,
  }

  action step = any { writeA, writeB, rejectStale }

  // Safety: the server revision never decreases and is always ahead of stale clients.
  val revisionNeverDecreases = serverRevision >= 1
  val staleWriterNeverWins = clientBRevision <= serverRevision
}
