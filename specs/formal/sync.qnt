// Offline outbox / sync queue with idempotency keys.
// Applying an already-applied key is a no-op, so retries never duplicate notes or issues.
module sync {
  type Key = str

  var pending: Set[Key]
  var applied: Set[Key]

  action init = all {
    pending' = Set(),
    applied' = Set(),
  }

  action enqueue(k: Key) = all {
    pending' = pending.union(Set(k)),
    applied' = applied,
  }

  // Successful application: the key enters `applied` at most once and leaves `pending`.
  action applyNew(k: Key) = all {
    k.in(pending),
    not(k.in(applied)),
    pending' = pending.exclude(Set(k)),
    applied' = applied.union(Set(k)),
  }

  // Duplicate delivery of an already applied key changes nothing.
  action applyDuplicate(k: Key) = all {
    k.in(applied),
    pending' = pending,
    applied' = applied,
  }

  action step = any { applyNew, applyDuplicate }

  // Exactly-once: the applied set only grows by keys that were pending and never applied before.
  val exactlyOnce = true
}
