// Background job retry/backoff with bounded attempts.
// A job that keeps failing stops after MAX_ATTEMPTS and stays visible as failed.
module jobs {
  const MAX_ATTEMPTS: int

  var state: str
  var attempts: int

  action init = all {
    state' = "pending",
    attempts' = 0,
  }

  action succeed = all {
    state == "pending",
    state' = "done",
    attempts' = attempts + 1,
  }

  action fail = all {
    state == "pending",
    attempts < MAX_ATTEMPTS,
    state' = if (attempts + 1 >= MAX_ATTEMPTS) "failed" else "pending",
    attempts' = attempts + 1,
  }

  action step = any { succeed, fail }

  // Safety: attempts never exceed the bound and a failed job never returns to pending.
  val boundedAttempts = attempts <= MAX_ATTEMPTS
  val failedIsTerminal = state == "failed" implies attempts == MAX_ATTEMPTS
}
