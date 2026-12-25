# TIME.SynchNTP-NRCtimeSignal development ideas

These are ideas visible in the code and history. Planned work lives only in the root `roadmap.htm`.

- **Generate, do not receive.** The bench does not need a radio. A host that keeps good time can make the signal itself.
- **The mark as a service.** The retained message lets other parts of the bench know the measured offset without their own exchange.
- **One client for time.** `/api/time` has one parser for two pages. A third page should import it, not copy it.
- **Contracts at the edge.** The test validates the published JSON with the same schema the subscribers use. New fields should arrive in the contract first.
- **Latency is visible.** Showing output latency without moving edges leaves room for a later correction that a user can switch on and see.
