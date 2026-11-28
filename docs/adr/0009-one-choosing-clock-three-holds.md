# ADR-0009 — One choosing clock, three Holds, no Checkout Grant

- **Status:** Accepted
- **Date:** 2026-11-25

An admitted Fan gets **10 minutes to choose** and **three Holds**. The 10 minutes pause while
a Hold is live; every Hold has its own fresh 8 minutes to pay. When a Hold is released or
runs out, its Seats are free and the choosing time continues. The admission ends when the
choosing time is used up, when the third Hold ends without an Order, or at once when an
Order is CONFIRMED. `POST /orders` needs no second pass: it needs the Fan's own live Hold.

The rule before had a 10-minute idle clock that restarted after every Hold, a 30-minute
ceiling so nobody could camp, and a Checkout Grant to pay. The three-Hold limit does the
ceiling's job by itself (10 + 3 × 8 = 34 minutes at most) and also stops a Fan from
holding and releasing good Seats for ever, which the ceiling only limited.

## Considered options

| Option | Why not |
|---|---|
| Idle clock + 30-minute ceiling + Checkout Grant (the design before) | three mechanisms for one question; the Grant repeats what a live Hold already proves |
| One fixed 20-minute admission | in the worst case 100,000 Fans pass in 200 minutes instead of 100 |
| One fixed 10-minute admission that never pauses | a Fan who is paying loses choosing time, and a Hold made late cannot be released and changed |
| No limit on Holds | one Fan can block four good Seats for as long as the admission lasts |

## Consequences

- The gateway keeps one end time per Fan and moves it: a Hold made adds its time, an early
  release gives the unused part back, an expiry changes nothing. Two small hashes hold the
  count and each Hold's end (DATA-MODEL §6).
- Only a Hold that succeeded counts; a lost race or a declined card does not. Two live Holds
  overlap but both add their time, so the stay can be longer than the choosing time plus the
  real waiting, never longer than 34 minutes.
- Without the Grant, `inventory` is the one that knows whose Hold it is: reading a Hold as
  another Fan answers 404, and `confirm_sold` checks the Fan again.
- A new problem type, 403 `/problems/hold-limit`. The frontend adopts it after the backend is
  done (FRONTEND-DEVIATIONS).
- RF-07 (the Checkout Grant) is replaced.
