namespace Api.Services.AI.Models
{
    /// <summary>
    /// Configuration options for AI kernel provider selection and initialization.
    /// Supports switching between Ollama (local), OpenAI (cloud), and Azure OpenAI (cloud) without code changes.
    /// </summary>
    public class AiOptions
    {
        /// <summary>
        /// Gets or sets the AI provider: "Ollama", "OpenAi", or "AzureOpenAi"
        /// </summary>
        public string Provider { get; set; } = "Ollama";

        /// <summary>
        /// Ollama base URL (e.g., "http://localhost:11434")
        /// </summary>
        public string OllamaBaseUrl { get; set; } = "http://localhost:11434";

        /// <summary>
        /// Ollama model name (e.g., "llama3.2")
        /// </summary>
        public string OllamaModel { get; set; } = "llama3.2";

        /// <summary>
        /// OpenAI model id (e.g., "gpt-4.1-mini")
        /// </summary>
        public string OpenAiModel { get; set; } = "";

        /// <summary>
        /// OpenAI API key (non-Azure)
        /// </summary>
        public string OpenAiApiKey { get; set; } = "";

        /// <summary>
        /// Azure OpenAI deployment name (for future use)
        /// </summary>
        public string AzureDeploymentName { get; set; } = "";

        /// <summary>
        /// Azure OpenAI endpoint URL (for future use)
        /// </summary>
        public string AzureEndpoint { get; set; } = "";

        /// <summary>
        /// Azure OpenAI API key (for future use)
        /// </summary>
        public string AzureApiKey { get; set; } = "";
    }
}
