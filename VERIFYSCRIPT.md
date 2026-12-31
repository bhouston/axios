# VerifyScript study of Axios

This branch adds contracts for a [VerifyScript case study](https://github.com/bhouston/verifyscript/tree/main/studies/expansion).

```sh
npm run verify
```

Expect 43 verified functions and zero diagnostics. The checks cover data URL size estimates, byte classification, header, cookie and URL handling, the default status check, subnet comparison, interceptor bookkeeping, numeric defaults and predicates. The finite-number conversion stores the coerced number in a local variable to avoid an assignment within another expression. The proofs exclude network effects.
