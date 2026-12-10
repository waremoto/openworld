# Ephemeral continuation handoffs

The single Orkest skill can write a compact, topic-keyed continuation file here
when explicitly requested. It records read order, actual request, branch/HEAD,
phase/next action, receipts, pending inputs and in-flight decisions. Verify stale
scratch against Git. Never stage a handoff, clear the person's session or infer
completion from it. Durable history belongs in [LOGBOOK](../LOGBOOK.md).
