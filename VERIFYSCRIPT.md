# VerifyScript study of Axios

This branch adds contracts for a [VerifyScript case study](https://github.com/bhouston/verifyscript/tree/main/studies/expansion). Run the following commands from the project root with the VerifyScript CLI on your path.

```sh
vsc check --isolated lib/adapters/adapters.js lib/adapters/fetch.js lib/adapters/http.js \
  lib/core/AxiosError.js lib/core/AxiosHeaders.js lib/core/InterceptorManager.js \
  lib/core/dispatchRequest.js lib/helpers/ZlibHeaderTransformStream.js lib/helpers/buildURL.js \
  lib/helpers/estimateDataURLDecodedBytes.js lib/helpers/isAbsoluteURL.js \
  lib/helpers/sanitizeHeaderValue.js lib/helpers/shouldBypassProxy.js lib/utils.js
```

Expect 33 verified functions and zero diagnostics. The checks cover data URL size estimates, byte classification, header and URL handling, interceptor bookkeeping, numeric defaults and predicates. The finite-number conversion stores the coerced number in a local variable to avoid an assignment within another expression. The proofs exclude network effects.
