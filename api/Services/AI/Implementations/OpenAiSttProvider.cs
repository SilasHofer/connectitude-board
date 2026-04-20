using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text.Json;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Speech-to-text backed by OpenAI's hosted Whisper API (whisper-1).
    /// Much faster than running Whisper.net locally on CPU — the audio is a
    /// small WAV payload, and the API typically replies in ~1–3s for short clips.
    /// Reuses <see cref="AiOptions.OpenAiApiKey"/> so no extra key is needed.
    /// </summary>
    public class OpenAiSttProvider : ISttProvider
    {
        private const string Endpoint = "https://api.openai.com/v1/audio/transcriptions";
        private const string Model = "whisper-1";

        private readonly AiOptions _aiOptions;
        private readonly SttOptions _sttOptions;
        private readonly ILogger<OpenAiSttProvider> _logger;
        private readonly HttpClient _httpClient;

        public bool IsReady => !string.IsNullOrWhiteSpace(_aiOptions.OpenAiApiKey);

        public OpenAiSttProvider(
            AiOptions aiOptions,
            SttOptions sttOptions,
            IHttpClientFactory httpClientFactory,
            ILogger<OpenAiSttProvider> logger)
        {
            _aiOptions = aiOptions;
            _sttOptions = sttOptions;
            _logger = logger;
            _httpClient = httpClientFactory.CreateClient("openai-stt");
            _httpClient.Timeout = TimeSpan.FromSeconds(60);
        }

        public async Task<string> TranscribeAsync(Stream audioStream, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(_aiOptions.OpenAiApiKey))
                throw new InvalidOperationException(
                    "OpenAI API key is not configured. Set AI_OPENAI_API_KEY or switch STT_PROVIDER to 'Local'.");

            using var form = new MultipartFormDataContent();
            var fileContent = new StreamContent(audioStream);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("audio/wav");
            form.Add(fileContent, "file", "recording.wav");
            form.Add(new StringContent(Model), "model");

            if (!string.IsNullOrWhiteSpace(_sttOptions.Language)
                && !string.Equals(_sttOptions.Language, "auto", StringComparison.OrdinalIgnoreCase))
            {
                form.Add(new StringContent(_sttOptions.Language), "language");
            }

            using var req = new HttpRequestMessage(HttpMethod.Post, Endpoint);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _aiOptions.OpenAiApiKey);
            req.Content = form;

            var sw = Stopwatch.StartNew();
            using var resp = await _httpClient.SendAsync(req, ct);
            var body = await resp.Content.ReadAsStringAsync(ct);
            sw.Stop();

            if (!resp.IsSuccessStatusCode)
            {
                _logger.LogError("OpenAI Whisper failed ({Status}) in {Ms} ms: {Body}",
                    (int)resp.StatusCode, sw.ElapsedMilliseconds, body);
                throw new InvalidOperationException(
                    $"OpenAI Whisper request failed: {(int)resp.StatusCode} {resp.ReasonPhrase}");
            }

            using var doc = JsonDocument.Parse(body);
            var text = doc.RootElement.TryGetProperty("text", out var t) ? t.GetString() ?? "" : "";
            text = text.Trim();

            _logger.LogInformation("OpenAI Whisper transcribed in {Ms} ms ({Chars} chars): \"{Preview}\"",
                sw.ElapsedMilliseconds, text.Length, text[..Math.Min(text.Length, 80)]);

            return text;
        }
    }
}
