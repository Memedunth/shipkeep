# domain

This library was generated with [Nx](https://nx.dev).

## Building

Run `nx build domain` to build the library.

## Running unit tests

Run `nx test domain` to execute the unit tests via [Vitest](https://vitest.dev/).

## Scheduler timestamps and server liveness

Under normal operation (a server stored as `ready`, with heartbeats sent every 5 s and recorded once the previous record is at least 7.5 s old), `observedStatus` turns silence duration into an observed node status, and the scheduler and deployment pipeline decide whether to place, wait, or move on ([#967](https://github.com/shipkeepdev/shipkeep/pull/967)):

| Time since last heartbeat (normal operation)                | Observed status (`observedStatus`) | Placement decision (`placeReplica` / `awaitedServers`)                                                                                                          | Pipeline behaviour                                                                                  |
| ----------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `< 15 s` (freshly heard, including minor future clock skew) | `ready`                            | Eligible for placement subject to architecture, labels, capacity, ports, volumes, and databases                                                                 | Places immediately                                                                                  |
| `15.01 s` (`>= 15 s` and `< 60 s`)                          | `suspect`                          | `placeReplica` rejects with `not_ready`; `awaitedServers` waits for it when it runs (or last ran) the workload, or when no `ready` server can take the workload | Stays in `scheduling` (`wait`) and retries instead of moving off a briefly quiet server             |
| `>= 60 s` (past lease expiry)                               | `down`                             | `placeReplica` rejects with `not_ready`; `awaitedServers` does not wait for it                                                                                  | Places on another eligible server if available, or fails the deployment (`done`) if none can run it |

### Control plane restart grace period

After a control plane restart, `observedStatus(node, now, listeningSince)` does not judge a stored `ready` server `down` until the control plane has been listening to agents for at least 60 s (`now - listeningSince >= 60_000`). During that 60 s window, a server silent for 60 s or more (or with no recorded heartbeat yet) reads as `suspect` for placement, so deployments stay in `scheduling` and wait for agents to reconnect instead of immediately failing or migrating to the first server that reconnects. Servers already stored as `down` (or `enrolling`, `draining`, `removed`) keep their stored status.

### Page status vs. scheduling behaviour

The Servers page shows `observedStatus` without the placement grace window, as it was when the list was read. The page of one server reads it again every 30 seconds. Scheduling combines `observedStatus(..., listeningSince)` with `awaitedServers` to wait and retry while a server is `suspect` or within the startup grace period.

### Relevant tests

- Placement filtering and `awaitedServers`: [`src/lib/scheduler.spec.ts`](src/lib/scheduler.spec.ts)
- Liveness thresholds (`15 s` / `60 s`) and `listeningSince` grace: [`../../apps/api/src/modules/fleet/domain/node.spec.ts`](../../apps/api/src/modules/fleet/domain/node.spec.ts)
- Pipeline wait, retry, and control plane startup grace: [`../../apps/api/src/modules/deployments/application/deployment-pipeline.spec.ts`](../../apps/api/src/modules/deployments/application/deployment-pipeline.spec.ts)
