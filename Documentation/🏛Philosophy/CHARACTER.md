# TIME.SynchNTP-NRCtimeSignal character

**What it cares about:** the edge of the dash. A time signal is judged by when it starts, not by how it sounds.

## Voice

The design notes are in a long comment in `index.html`:

- "You are not being asked to hear a pitch, you are being asked to hear an edge." (`index.html:23`).
- "...would be a signal that sounds nearly right, which is the worst kind." (`index.html:28`).
- "setTimeout cannot place an edge. It is a request, honoured whenever the main..." (`index.html:38`).

The page itself explains its choices to the user: "Playing needs a click first — a browser will not let a page that has not been touched make a sound."

## Odd choices

- The 29th pip is not omitted, unlike CHU and WWV.
- The silence can be 10 s "as announced" or 6 s, the 2011 length.
- `dist/` is committed, and `npm run check` fails if it differs from a fresh build.
- Each tab gets a random `instance` id, so two live tabs can be told apart.

## Scars

The mark is retained, so its instants can be old. The Rust subscriber reads only `offsetMs` for this reason (`POD.THICK/AUDIO.komand/src/time_of_day.rs:13`-`20`).
