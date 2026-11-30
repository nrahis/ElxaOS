# ElxaOS build numbering

When you change ElxaOS, update the `application-build` meta tag in `index.html` as part of the same change, without waiting for a reminder. Read the current value first and bump it once per completed software update. Keep related edits for one update under the same build number.

- For a fix-only update, append `F0` to a plain build number or increment the existing fix number. For example, `500` becomes `500F0`, then `500F1`.
- For an update that adds a feature, increment the base number and drop any fix suffix. For example, either `500` or `500F1` becomes `501`.
- Documentation, planning and branch management alone leave the build number unchanged.
