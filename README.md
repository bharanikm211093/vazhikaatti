# Vazhikaatti (வழிகாட்டி)

*"The one who shows the way."*

A voice-first assistant that helps people in India find government schemes and services, understand the exact process, and get a pre-filled application, by speaking in their own language.

Built for **India Runs on Voice**, a Scaler × Wispr Flow hackathon.

## Status

Work in progress (Round 2 prototype).

## Run locally

```bash
docker compose up
```

The app starts without any API keys. To enable optional features, copy `.env.example` to `.env` and add your own keys. Never commit `.env`.

## Safety and privacy

- No secrets are stored in this repository. Keys live only in a local `.env` file, which git ignores.
- The assistant never asks for Aadhaar numbers, OTPs or bank details by voice.
- Scheme information is sample data and must be verified against official sources such as myScheme.
