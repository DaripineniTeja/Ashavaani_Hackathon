# Privacy notice (prototype)

**Operator:** [operator name and address to be supplied]  
**Contact:** [privacy contact to be supplied]  
**Effective date:** 27 November 2026

AshaVaani is a synthetic-data prototype. It demonstrates collection of worker account details and structured visit documentation for workflow testing. The purpose is documentation support, not diagnosis or treatment. Storage location, retention schedule and production subprocessors must be selected by the future operator.

AshaVaani does not record or store raw audio. Microphone recordings are uploaded only to AshaVaani’s own Whisper speech service (`stt/`, runs on the operator’s server), transcribed in memory and discarded. Only if that service is not configured does the app fall back to the browser Web Speech API, which in Chrome/Edge streams audio to the browser vendor’s online service. Typed input is always available. When `ANTHROPIC_API_KEY` is configured, the transcript text (not audio) is sent to Anthropic’s Claude API (`claude-opus-5-5`) to extract visit activities; without it, extraction runs on AshaVaani’s server with deterministic demo rules. The operator must review Anthropic’s data-processing terms before any non-synthetic use. Authorized workers can access assigned records; supervisors see permitted summaries; administrators manage the service but do not automatically receive identifiable health-record access. Requests for access, correction or deletion should be sent to the contact above.

Safeguards include access controls, encrypted transport in production, protected sessions, audit events and data minimisation. Third-party speech or AI providers are disabled unless explicitly configured and reviewed. This prototype has not undergone professional legal, privacy or security review and must not contain real patient data.
