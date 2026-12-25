---
title: Post title goes here
date: 2026-12-30
summary: One sentence that shows up in link previews.
draft: false
# image: assets/img/my-card.png   (optional: 1200x630 picture for link previews)
---

Copy this file to a new name (e.g. `curious-agent.md`, no underscore at the start), edit it, then run `python build.py`.
The file name becomes the address: `curious-agent.md` → `aristurtle99.github.io/writing/curious-agent.html`.

## A section heading

Normal paragraphs are just text. **Bold**, *italic*, `inline code`, and [links](https://github.com/Aristurtle99) work as usual.

Inline maths goes between single dollar signs: the loss is $L = -\log p_\theta(x)$.

Display maths goes between double dollar signs:

$$
\mathcal{L}_{\text{VICReg}} = \lambda\, s(Z, Z') + \mu\, [v(Z) + v(Z')] + \nu\, [c(Z) + c(Z')]
$$

Images: put the file in `assets/img/` and write

![What the image shows](../assets/img/example.png)

Code:

```python
loss = criterion(prediction, target)
loss.backward()
```

> A quote or a key takeaway.

| setting | embedding spread |
|---|---|
| EMA | 0.18 |
| EMA + VICReg | 1.38 |
