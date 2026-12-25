# Leaf reference features and optional LiteRT

The original Keras file remains the default. From LeafDiseaseAPI, install the constrained requirements and run
`python experiments/export_lite.py /tmp/leaf-export` with a **new** directory.
For the experimental CPU path install `ai-edge-litert==2.5.0` on Linux x86-64,
then set `LEAFGUARD_LITE_DIR=/tmp/leaf-export` and run `python test_api.py`.
Keep the export and its manifest together in trusted, read-only storage. Hash checks detect accidental corruption.
Only the FP32 backbone and float head are used. Clear the variable and restart to return to TensorFlow.
The default Docker image does not include LiteRT or the export.

## Reference bank

Source photos from [Singh et al., PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset/tree/5467f6012d78d1c446145d5f582da6096f852ae8),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See plantdoc.json for individual source URLs and
SHA-256 filenames. The distributed derivative contains only resized, pooled, normalized, float16 features.
The first 40 eligible training split photos are calibration examples. The remaining 156 form
the positive reference bank. The split is ordered by source class and is not representative of all crops.
Download each referenced URL under its specified filename into a private directory.
Run `PYTHONPATH=. python experiments/reference_bank.py /tmp/leaf-export PHOTO_DIR /tmp/rebuilt.npz`
to reproduce the bank. No evaluation images are used to build the bank.

The check compares the normalized 1280-dimensional MobileNet feature vector to its nearest reference.
A similarity below 0.51 causes a retake prompt. This conservative threshold was selected after exploring
the development sample. It cannot certify that a plant species or disease is supported.
Independent field evaluation and subgroup calibration remain release requirements.
