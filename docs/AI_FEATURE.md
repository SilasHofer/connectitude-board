# Notes
Board must be saved for the input to AI to be available.
For testing we have text input and it waits for you to send it if you used voice, but we can change this with a bool like we did for the select widget type thing while demo.

# AI Widget Management

Natural language control of dashboard widgets — add, move, resize, and delete widgets by typing or speaking commands.

---

## Architecture

```
Frontend (Angular)          API (.NET + Semantic Kernel)         LLM Provider
+-----------------+        +----------------------------+       +-----------+
| AI Command Bar  |------->| AiController               |       |           |
| - Text input    |  POST  |   /api/ai/interpret        |       |  Ollama   |
| - Voice (mic)   |------->|   /api/ai/transcribe       |       | (llama3.2)|
| - Preset chips  |        |                            |       |           |
+-----------------+        | AiWidgetOrchestrator       |------>|  or       |
       ^                   |   1. Load layout from DB   |       |           |
       |                   |   2. Build prompt (catalog |       | Azure     |
       | Updated layout    |      + layout state)       |<------| OpenAI    |
       +-------------------+   3. Send to LLM           |       +-----------+
                           |   4. Parse JSON response   |
                           |   5. Validate action       |       +-----------+
                           |   6. Apply to DB           |       | Whisper   |
                           |   7. Return updated layout |       | (local)   |
                           +----------------------------+       +-----------+
```

### Key Components

| File | Purpose |
|------|---------|
| `api/Controllers/AiController.cs` | REST endpoints for interpret, transcribe, catalog |
| `api/Services/AI/Implementations/AiWidgetOrchestrator.cs` | Core flow: prompt -> LLM -> parse -> validate -> apply |
| `api/Services/AI/Prompts/SystemPrompts.cs` | Builds the prompt with widget catalog and layout state |
| `api/Services/AI/Implementations/AiValidator.cs` | Validates actions before applying (type exists, widget found, grid bounds) |
| `api/Services/AI/Implementations/PositionResolver.cs` | Converts semantic positions ("top_right") to grid coordinates |
| `api/Services/AI/Implementations/WidgetCatalog.cs` | Source of truth for widget types, defaults, and aliases |
| `api/Services/AI/Implementations/OllamaKernelFactory.cs` | Semantic Kernel factory for local Ollama |
| `api/Services/AI/Implementations/AzureOpenAiKernelFactory.cs` | Semantic Kernel factory for Azure OpenAI |
| `api/Services/AI/Implementations/WhisperSttProvider.cs` | Local speech-to-text via Whisper.net |
| `app/src/app/components/ai-command-bar/` | Angular component: text input, voice recording, preset dropdown |

---

## Supported Actions

| Action | Example Command | What Happens |
|--------|----------------|--------------|
| **Create** | "Add a green cross widget" | Creates widget with catalog defaults at next available position |
| **Move** | "Move the last widget to the top right" | Resolves semantic position server-side, updates coordinates |
| **Resize** | "Make the last widget wider" | Adjusts width/height by ~3 units per step |
| **Delete** | "Delete the green cross widget" | Removes widget and its inputs from the database |

The LLM returns a structured JSON action; it never directly modifies the database. All changes go through validation first.

---

## Current LLM Setup (Ollama + llama3.2)

Configured in `api/appsettings.json`:

```json
{
  "AiOptions": {
    "Provider": "Ollama",
    "OllamaBaseUrl": "http://localhost:11434",
    "OllamaModel": "llama3.2"
  }
}
```

**Requirements:**
- [Ollama](https://ollama.com/) running locally
- Model pulled: `ollama pull llama3.2`

**Limitations of llama3.2:**
- Slower responses (~3-10 seconds per command)
- Occasionally produces malformed JSON (the parser handles common artifacts like markdown fences)
- May struggle with very complex commands (the system is designed for one action per command)

---

## Switching to Azure OpenAI (Future)

No code changes needed. Update `appsettings.json`:

```json
{
  "AiOptions": {
    "Provider": "AzureOpenAi",
    "AzureDeploymentName": "your-deployment-name",
    "AzureEndpoint": "https://your-resource.openai.azure.com/",
    "AzureApiKey": "your-api-key"
  }
}
```

The `IAiKernelFactory` abstraction means the orchestrator, prompts, and validation are completely provider-agnostic. Azure OpenAI (GPT-4o etc.) will be faster and more reliable at following the JSON output schema.

---

## Voice Input (Whisper STT)

Configured in `api/appsettings.json`:

```json
{
  "SttOptions": {
    "ModelName": "ggml-base",
    "ModelDirectory": "models",
    "Language": "auto"
  }
}
```

- Uses [Whisper.net](https://github.com/sandrohanea/whisper.net) (local, no cloud dependency)
- Model auto-downloads on first use to the `models/` directory
- Available models: `ggml-tiny` (fast), `ggml-base` (balanced), `ggml-small` (better multilingual), `ggml-medium`, `ggml-large-v3`
- Frontend records audio as 16kHz mono WAV, sends to `POST /api/ai/transcribe`

**Future:** Can be swapped to Azure Speech Services or any cloud STT by implementing the `ISttProvider` interface — same pattern as the LLM provider switch.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/ai/interpret` | Send a natural language command. Body: `{ layoutName, command }` |
| `POST` | `/api/ai/transcribe` | Upload audio for speech-to-text. Multipart form: `audio` file |
| `GET` | `/api/ai/catalog` | List all supported widget types with their inputs and defaults |

---

## How It Stays Robust

1. **Validation layer** — Every LLM response is validated against the catalog and layout state before anything is written to the database
2. **Clarification flow** — If the LLM can't determine the intent or is missing information, it asks the user instead of guessing
3. **One action per command** — Keeps each operation atomic and easy to reason about
4. **Catalog as source of truth** — Widget types, defaults, and aliases are defined once in `WidgetCatalog.cs` and used everywhere
5. **Provider abstraction** — Switching LLM or STT providers requires only config changes
