# Time Signal manual

This manual uses ASD-STE100 Simplified Technical English.

## Purpose

The Time Signal app makes the Canadian official time signal in your browser. It plays an 800 Hz pip at each second. It stops the pips before the mark. It plays a long dash at the minute. The app also sends the next mark time on the message bus.

## Before you start

- Serve the page from a host that answers `GET /api/time`.
- Connect a speaker or headphones.
- Use a browser with Web Audio.

Without `/api/time`, the app plays against the clock of your computer.

## The screen

![The Time Signal page with the minute map and the reference table](../%F0%9F%93%B8Shots/time-signal.png)

The picture was made with a test reply for `/api/time`. The values are not from a real host.

| Area | Content |
| --- | --- |
| Time readout | The official time and the correction |
| Minute map | One box for each second: pip, silence or dash |
| Buttons | Play, Arm for the hour, Arm every minute, Stop |
| Silence list | 10 seconds or 6 seconds |
| Level | Output level from -40 dBFS to 0 dBFS |
| The reference | Time source, host discipline, offset, delay, latency, mark |

## Operate the app

CAUTION: A high level can damage hearing and equipment. Set a low level before you press a play button.

1. Set the level slider to a low value.
2. Select the silence length.
3. Press **Play the minute now** to hear one minute.
4. Press **Arm for the hour** to hear the last minute before each hour.
5. Press **Arm every minute** to hear each minute.
6. Press **Stop** to end the sound.

The browser permits sound only after a click. Stop also removes the mark from the bus.

## Read the reference table

- **Offset applied** is the measured difference between your clock and the host clock.
- **Round-trip delay** is the time for one exchange with the host.
- **Host discipline** tells whether the host says its clock is synchronised.
- **Output latency** is reported. The app does not correct it.

## Troubleshooting

| Problem | Cause | Action |
| --- | --- | --- |
| No sound | The tab is muted or has no output | Unmute the tab and select an output |
| A problem card shows for audio | The browser has no Web Audio | Use a different browser |
| "Not reached" as the time source | `/api/time` does not answer | Open the app from the operating system shell |
| "Unknown" host discipline | The host does not report its clock state | Check the time service of the host |
| The mark is not published | The message broker does not answer | Check the broker |

## Limits

- The app is a bench reference. It is not a broadcast of the National Research Council.
- The accuracy depends on the host clock.
- The output latency of your sound device is not removed.
