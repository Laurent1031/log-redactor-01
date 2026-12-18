# Fastest Log Secret Redactor

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Laurent1031/log-redactor-01/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Laurent1031/log-redactor-01/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun bounty "Fastest Log Secret Redactor: Mask PII &
Keys". It sanitizes one log file: every API key
(`/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g`) becomes `[KEY]`, then every email
address (`/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g`) becomes
`[EMAIL]`, then every card number (`/\b(?:\d{4}[- ]?){3}\d{4}\b/g`)
becomes `[CARD]`, each pass applied to the previous pass's result and
every other byte left exactly as it was.

Speed notes: the file is processed as latin1 (one character per byte),
which is byte-for-byte equivalent here because every character the
patterns name is ASCII and ASCII bytes never occur inside a multi-byte
UTF-8 sequence. The email pass is a scanner anchored on `@` that
reproduces the regex's leftmost, greedy semantics exactly instead of
trying the pattern at every position; the key and card passes are
equivalent, faster spellings of the brief's patterns, skipped when
their trigger character is absent.

## Run

Requires Node.js 22. The program reads the only file in
`$MAKEFUN_INPUT_DIR` (fallback `/input`) and writes the sanitized log
to the same basename with a `.out` extension in `$MAKEFUN_OUTPUT_DIR`
(fallback `/output`):

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```
