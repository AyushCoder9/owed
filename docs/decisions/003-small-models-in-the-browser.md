# 3. A small trained model backs up the exact rules

Two steps read free text: naming the kind of case, and labelling a company's reply. Both began as word lists. On messages worded in ways the lists had never seen, they got 7 of 72 and 18 of 56 right.

We compared letter groups, word vectors, both together, and a fine-tuned 0.6B model. See [research](../research.md).

**Decision.** Exact rules go first. A model of about 130 KB, trained by [`ml/classify.py`](../../ml/classify.py), reads what they miss. It answers only above a confidence limit set by cross-validation, and the screen says it's a reading and not a match. If it's unsure and a hosted model is connected, that is asked, and its quote must be found word for word in the reply.

**Why not the fine-tuned model.** It scored higher, but free hosting can't serve it, and the text would have to leave the device.
