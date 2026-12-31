// Offline outbox / sync queue with idempotency keys.
// Applying an already-applied key is a no-op, so retries never duplicate effects.
module sync {
  var pending: bool
  var applied: bool

  action init = all {
    pending' = false,
    applied' = false,
  }

  // Enqueue an operation (idempotency key not yet applied).
  action enqueue = all {
    not(applied),
    pending' = true,
    applied' = applied,
  }

  // Successful application: the key enters `applied` once and leaves `pending`.
  action applyNew = all {
    pending,
    not(applied),
    pending' = false,
    applied' = true,
  }

  // Duplicate delivery of an already applied key changes nothing.
  action applyDuplicate = all {
    applied,
    pending' = pending,
    applied' = applied,
  }

  action step = any { enqueue, applyNew, applyDuplicate }

  // Safety: an applied key is never pending again (no duplicate effect possible).
  val noPendingAppliedOverlap = not(pending and applied)
  val appliedIsAbsorbing = applied implies not(pending)
}
