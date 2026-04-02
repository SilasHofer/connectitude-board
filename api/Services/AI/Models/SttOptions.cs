namespace Api.Services.AI.Models
{
    public class SttOptions
    {
        /// <summary>
        /// Whisper GGML model name (e.g. "ggml-base", "ggml-small", "ggml-medium").
        /// "base" is fast, "small" is better for Swedish/multilingual.
        /// </summary>
        public string ModelName { get; set; } = "ggml-base";

        /// <summary>
        /// Directory where GGML model files are stored.
        /// Defaults to "models" under the API root.
        /// </summary>
        public string ModelDirectory { get; set; } = "models";

        /// <summary>
        /// Language hint for Whisper. "auto" for auto-detect, "sv" for Swedish, "en" for English.
        /// </summary>
        public string Language { get; set; } = "auto";
    }
}
