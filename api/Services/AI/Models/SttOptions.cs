namespace Api.Services.AI.Models
{
    public class SttOptions
    {
        /// <summary>
        /// STT provider: "OpenAi" (cloud Whisper API, fast) or "Local" (Whisper.net on CPU).
        /// Empty auto-selects: OpenAi when AI_OPENAI_API_KEY is set, otherwise Local.
        /// </summary>
        public string Provider { get; set; } = "";

        /// <summary>
        /// Whisper GGML model name used by the Local provider (e.g. "ggml-base", "ggml-small").
        /// Ignored by the OpenAi provider (always uses whisper-1).
        /// </summary>
        public string ModelName { get; set; } = "ggml-base";

        /// <summary>
        /// Directory where GGML model files are stored (Local provider only).
        /// </summary>
        public string ModelDirectory { get; set; } = "models";

        /// <summary>
        /// Language hint for Whisper. "auto" for auto-detect, "sv" for Swedish, "en" for English.
        /// </summary>
        public string Language { get; set; } = "auto";
    }
}
