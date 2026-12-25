# Browser models

- `yamnet/`: Google's [YAMNet](https://www.kaggle.com/models/google/yamnet/tfJs/tfjs/1) sound classifier,
  Apache License 2.0. Modified: weights compressed from 32-bit floats to 8-bit integers (16 MB to 4 MB).
- `tfjs-wasm/`: runtime files copied from `@tensorflow/tfjs-backend-wasm` 4.22.0, Apache License 2.0.
  Copy them again whenever that package version changes.

Used by `lib/cough-detector.ts` to check that a recording contains a cough. YAMNet recognises everyday
sounds. It does not detect any illness.

Licence text: https://www.apache.org/licenses/LICENSE-2.0
