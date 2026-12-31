// GitHub publication idempotency.
// Republishing the same ticket updates the existing external issue instead of creating a duplicate,
// and a publication idempotency key maps to a single external issue number.
module github {
  var nextIssueNumber: int
  var ticketIssue: int
  var idempotencyKeyUsed: bool

  action init = all {
    nextIssueNumber' = 1,
    ticketIssue' = 0,
    idempotencyKeyUsed' = false,
  }

  // First successful publication creates issue #1 for the ticket.
  action publishNew = all {
    ticketIssue == 0,
    not(idempotencyKeyUsed),
    ticketIssue' = nextIssueNumber,
    nextIssueNumber' = nextIssueNumber + 1,
    idempotencyKeyUsed' = true,
  }

  // Retry with the same idempotency key returns the stored issue and creates nothing new.
  action publishDuplicate = all {
    idempotencyKeyUsed,
    ticketIssue' = ticketIssue,
    nextIssueNumber' = nextIssueNumber,
    idempotencyKeyUsed' = true,
  }

  // Later publication for the same ticket patches the existing issue.
  action publishUpdate = all {
    ticketIssue > 0,
    ticketIssue' = ticketIssue,
    nextIssueNumber' = nextIssueNumber,
    idempotencyKeyUsed' = idempotencyKeyUsed,
  }

  action step = any { publishNew, publishDuplicate, publishUpdate }

  // Safety: a ticket can own at most one external issue number.
  val singleExternalIssue = ticketIssue <= nextIssueNumber - 1
}
