# claude-pets

Keep a cat or a dog in a Claude Code side pane: feed it, pet it, play with it, let it sleep, give it a name.

![A cat and a dog walking, sad, eating and asleep](assets/preview.png)

中文：[README.md](README.md)

## Install

In the Claude Code prompt:

```
/plugin install pets --marketplace will0715/claude-pets
```

Press `y` at `Add marketplace?`, then Enter to pick the install scope. It works right away.

Works in Claude Code in the terminal and in the Code tab of Claude Desktop.

## Use

- Pets are drawn as pixel art and wander around; click one to pet it. Drawing two needs a pane about 34 rows tall, and each one more drawn takes 13; short of that the selected pet is drawn first and the others take one line each: name, stats and what they would say
- The art is 28 columns wide, so the pane needs at least 29; in a narrower one its right side is cut off
- `/pets` opens the pet pane (when the terminal is narrower than 144 columns, the automatic pane waits until it is wide enough; opening it with the command always works)
- Pane keys (click the pane or press `ctrl+x tab` first):

| Key | Action |
|---|---|
| `f` | Feed |
| `t` | Pet |
| `p` | Play |
| `s` | Sleep / wake up |
| `n` | Next pet |
| `c` / `d` | Adopt a cat / dog |
| `r` | Rename |
| `x` | Rehome |

## Commands

Add a pet's name at the end to target it; without one, the command acts on the selected pet. The pane and messages are in Traditional Chinese.

```
/pets feed [name]
/pets pet [name]
/pets play [name]
/pets sleep [name]
/pets next [name]            # next pet, or select the named one
/pets release [name]         # rehome
/pets cat [name]             # adopt a cat, optionally naming it
/pets dog [name]             # adopt a dog
/pets rename <new name> [name]
/pets log                    # the last 20 things that happened
```

## A pet's life

- Fullness, fun and energy drop every minute (−1, −2, −1; sleeping restores energy +6)
- Below 25 fullness a pet goes to eat by itself; below 20 energy it naps for 10 minutes. It eats first if it would wake up hungry. Time keeps passing while Claude Code is closed (up to 12 hours are caught up)
- Pets do not play by themselves: fun comes from you
- Any stat below 25 makes a pet sad: it sits still, sheds a tear, and it shows what it misses (`food?` / `play?` / `zzz?`)
- Pets wander, dash and sit at random, each at its own speed
- Playing picks a random toy (cats: yarn, wand, toy mouse; dogs: ball, frisbee, stick)
- New pets are kittens and puppies and grow up after 7 days, which changes what they are called (the art stays the same)
- Age shows next to the name; every 30 days is a birthday, logged and shown as `bday!`
- When two pets meet they may play together, sniff each other, or the cat may swat the dog
- Events go to a log (up to 30); the pane shows the last two, and coming back after 30 minutes away shows a one-line summary
- With several sessions open, only one of them triggers encounters, so they do not happen more often
- A notification fires once when fullness or fun drops below 25
- 22:00 to 07:00 is night: pets rest more and nap for 30 minutes
- Each pet has a personality: greedy, energetic or lazy
- After 2 hours of continuous work (no break over 10 minutes; only your own prompts and pet actions count), the selected pet flashes `break?` to remind you to rest
- Feeding, petting and playing build a bond (`<3` per 25 points); it fades by 5 a day after 3 days without contact. At 50 the pet says `hi!` in new sessions; at 80 it comforts you with `*pat*` when a tool fails

Pet data lives in each computer's Claude Code store, up to 4 pets.

## They watch you work

- `pytest`, `npm test` or `claude plugin test` passes: drawn pets that are free spin for 3 seconds, and every pet gains 5 fun
- A tool call fails: the selected pet sits for 2 seconds with `oops`; three failures in a row turn it into `...`
- While Claude is thinking: pets sit and wait with a blinking `?`
- Only local tool results are read: no model calls, no tokens

## How it's built

- **Rules apart from rendering**: stats, personalities, bonds and encounters are pure functions in `hooks/logic.ts`; drawing the pane and listening to Claude Code events live in `hooks/register.tsx`, and the art is in `hooks/pixels.ts`, so the rules are tested without Claude Code running
- **One set of pixel art, drawn two ways**: a terminal gets colored text, two pixels to a character, because iTerm blinks every time a picture is replaced; elsewhere lines of text have gaps between them, so it is an SVG
- **One set of pets across sessions**: every change reads the shared store and merges before writing, so one session never overwrites another with stale data; a heartbeat elects a leader session that alone triggers encounters and notifications
- **Life goes on while closed**: on reopening, hunger, sleep and self-feeding are caught up from the time away (up to 12 hours)
- **Reacts to your work without spending tokens**: test passes and failures are read from local tool results, never from the model

## Development

```
claude plugin validate .
claude plugin test .
```
