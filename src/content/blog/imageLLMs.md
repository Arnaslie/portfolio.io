---
title: "Image LLMs vs Text LLMs"
date: 2026-12-16
description: "How images can pack in more per token than text, and what makes a multimodal LLM different."
tags: [LLMs, Image, Text]
---

Would you look at that, images can compress more information per token than text. Render a page of text as an image and you can get an image:text token ratio of around 1:10, with most of the text still recoverable ([DeepSeek-OCR](https://arxiv.org/abs/2510.18234)). That's 10X baby, that's engineering.

I wondered what kind of architecture an LLM that reads images uses, versus one that is set up to process only text. We can also call this multimodal vs text. They share the same core, so multimodal models still process text, but there are typically two extra pieces: a vision encoder, which turns the image into embeddings, and a connector, which translates those into something the LLM understands. Together they decide how many tokens an image costs, and that's where the compression comes from. Boom, now ya know.
