# VerifyScript study of Axios

This branch adds contracts to the source for a [VerifyScript case study](https://github.com/bhouston/verifyscript/tree/main/studies/expansion). Run the following commands from the project root with the VerifyScript CLI on your path.

```sh
vsc check --isolated lib/utils.js
```

Expect 4 verified functions and zero diagnostics. The checks cover boolean and object classification, byte order mark removal on nonempty strings and suffix position bounds. They exclude the HTTP adapters.
